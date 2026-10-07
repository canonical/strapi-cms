"""
Copy the CMS's content from SQLite into Postgres.

Strapi builds the Postgres schema itself, the first time it boots against
an empty database. This does not try to reproduce that — it waits until
the tables exist and then moves the rows across, table by table, which is
the only part Strapi will not do for you.

What that means in practice: bring the stack up once so Strapi migrates a
fresh Postgres, then run this, then restart Strapi. `task migrate-sqlite`
does those steps in order.

Three things need translating on the way:

  * booleans — SQLite has no boolean type and Strapi writes 0 and 1,
    which Postgres rejects for a `boolean` column;
  * timestamps — some are milliseconds since the epoch and some are ISO
    strings, depending on which Strapi version wrote them;
  * sequences — rows arrive with their original ids, so every `id`
    sequence has to be wound forward afterwards or the next insert
    collides with row 1.

Tables are copied with foreign keys deferred rather than in dependency
order. The graph has cycles in it (a page's `created_by` points at an
admin user, whose own rows point back through the audit columns), so
there is no order that works.
"""

# Standard library
import argparse
import datetime
import os
import sqlite3
import sys

# Packages
import psycopg
from psycopg import sql

#: Never copied. These are Strapi's own bookkeeping: the migration log
#: describes what *this* database has already had done to it, and the
#: schema snapshot is what Strapi diffs against to decide whether the
#: tables need changing. Carrying either across makes the new database
#: lie about its own history.
SKIP = {
    "strapi_migrations",
    "strapi_migrations_internal",
    "strapi_database_schema",
}

EPOCH = datetime.timezone.utc


def sqlite_tables(conn):
    rows = conn.execute(
        "SELECT name FROM sqlite_master "
        "WHERE type = 'table' AND name NOT LIKE 'sqlite_%' "
        "ORDER BY name"
    ).fetchall()

    return [row[0] for row in rows]


def postgres_columns(cur, table):
    """Each column of `table`, with the type, in ordinal order."""
    cur.execute(
        """
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = %s
        ORDER BY ordinal_position
        """,
        (table,),
    )

    return {name: kind for name, kind in cur.fetchall()}


def as_timestamp(value):
    """
    A SQLite timestamp as something Postgres will take.

    Strapi has written these two ways. Newer rows are milliseconds since
    the epoch, which arrive here as an int; older ones are ISO strings,
    which Postgres parses itself and are handed over untouched.
    """
    if value is None or value == "":
        return None

    if isinstance(value, (int, float)):
        return datetime.datetime.fromtimestamp(value / 1000, tz=EPOCH)

    return value


def coerce(value, kind):
    if value is None:
        return None

    if kind == "boolean":
        if isinstance(value, str):
            return value.strip().lower() in {"1", "true", "t", "yes"}

        return bool(value)

    if kind.startswith("timestamp") or kind == "date":
        return as_timestamp(value)

    if kind in {"json", "jsonb"} and isinstance(value, (bytes, bytearray)):
        return value.decode("utf-8")

    if isinstance(value, bytes) and kind not in {"bytea"}:
        return value.decode("utf-8", "replace")

    return value


def clear(cur, tables):
    """
    Empty every target table, in one statement, before anything is
    copied.

    Not table by table as it is copied: TRUNCATE cascades to whatever
    references the table, and the tables are walked in name order, so
    truncating `contact_forms` late in the run silently deleted the
    `..._form_lnk` rows copied early in it. The page kept its contact
    form section and the section pointed at nothing.
    """
    if not tables:
        return

    joined = ", ".join(f'"{table}"' for table in tables)
    cur.execute(f"TRUNCATE TABLE {joined} CASCADE")


def copy_table(sqlite_conn, cur, table, verbose=False):
    """Move one table's rows. Returns how many, or None if skipped."""
    columns = postgres_columns(cur, table)

    if not columns:
        if verbose:
            print(f"  {table}: not in Postgres, skipped")

        return None

    source = sqlite_conn.execute(f'SELECT * FROM "{table}"')
    names = [description[0] for description in source.description]

    # Only the columns both sides have. A schema change between the two
    # would otherwise abort the whole copy over one dropped field.
    shared = [name for name in names if name in columns]
    dropped = [name for name in names if name not in columns]

    if dropped and verbose:
        print(f"  {table}: ignoring {', '.join(dropped)}")

    rows = source.fetchall()

    if not rows:
        return 0

    index = {name: names.index(name) for name in shared}
    quoted = ", ".join(f'"{name}"' for name in shared)
    placeholders = ", ".join(["%s"] * len(shared))

    payload = [
        tuple(coerce(row[index[name]], columns[name]) for name in shared)
        for row in rows
    ]

    cur.executemany(
        f'INSERT INTO "{table}" ({quoted}) VALUES ({placeholders})', payload
    )

    return len(payload)


def reset_sequences(cur):
    """
    Wind every id sequence past the rows just inserted.

    The rows kept their original ids, so the sequences still think they
    are at 1 and the next insert would collide.
    """
    cur.execute(
        """
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND column_default LIKE 'nextval%'
        """
    )
    moved = 0

    for table, column in cur.fetchall():
        # The table and column are identifiers, so they are composed
        # rather than passed as parameters; they come from the catalogue,
        # not from anything a user typed.
        statement = sql.SQL(
            "SELECT setval("
            "  pg_get_serial_sequence({table_name}, {column_name}),"
            "  COALESCE((SELECT MAX({column}) FROM {table}), 0) + 1,"
            "  false)"
        ).format(
            table_name=sql.Literal(table),
            column_name=sql.Literal(column),
            column=sql.Identifier(column),
            table=sql.Identifier(table),
        )
        cur.execute(statement)
        moved += 1

    return moved


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--sqlite",
        default=".tmp/data.db",
        help="the SQLite database to read (default: .tmp/data.db)",
    )
    parser.add_argument(
        "--dsn",
        default=os.environ.get("DATABASE_URL"),
        help="Postgres connection string, or DATABASE_URL",
    )
    parser.add_argument("--verbose", action="store_true")
    args = parser.parse_args()

    if not args.dsn:
        parser.error("No Postgres DSN: pass --dsn or set DATABASE_URL")

    if not os.path.exists(args.sqlite):
        parser.error(f"No SQLite database at {args.sqlite}")

    sqlite_conn = sqlite3.connect(f"file:{args.sqlite}?mode=ro", uri=True)
    sqlite_conn.text_factory = bytes_or_str

    tables = [name for name in sqlite_tables(sqlite_conn) if name not in SKIP]
    print(f"Copying {len(tables)} tables from {args.sqlite}")

    copied = skipped = total = 0

    with psycopg.connect(args.dsn) as conn:
        with conn.cursor() as cur:
            # Deferring the constraints rather than ordering the tables:
            # the foreign keys form cycles, so no order satisfies them.
            cur.execute("SET session_replication_role = replica")

            present = [
                table for table in tables if postgres_columns(cur, table)
            ]
            clear(cur, present)

            for table in tables:
                count = copy_table(sqlite_conn, cur, table, args.verbose)

                if count is None:
                    skipped += 1
                    continue

                copied += 1
                total += count

                if count and args.verbose:
                    print(f"  {table}: {count}")

            sequences = reset_sequences(cur)
            cur.execute("SET session_replication_role = DEFAULT")

        conn.commit()

    print(
        f"Copied {total} rows across {copied} tables "
        f"({skipped} not in Postgres), reset {sequences} sequences."
    )
    print("Restart Strapi so it reads the new rows.")


def bytes_or_str(value):
    """
    SQLite's text factory, kept permissive.

    Some columns hold text that is not valid UTF-8 — a password hash
    written as a blob, say — and the default factory raises on them,
    which would stop the copy over a column nobody reads.
    """
    try:
        return value.decode("utf-8")
    except UnicodeDecodeError:
        return value


if __name__ == "__main__":
    sys.exit(main())
