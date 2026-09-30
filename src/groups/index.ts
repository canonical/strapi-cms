import type { Core } from "@strapi/strapi";

/**
 * User groups: one place to say "these people hold these roles".
 *
 * Bubbles give us a role per part of the site per capability, and access
 * is granted by ticking those roles on a person in Settings → Users.
 * That works, and it does not scale: a team of nine looking after /pro
 * is nine people to tick, again for every capability, again whenever
 * somebody joins. A group says it once.
 *
 * The roles are written onto the members rather than resolved when a
 * request comes in, because Strapi's permission engine only ever reads
 * `admin_users_roles_links` — `findUserPermissions` joins straight
 * through it — and the bubble condition reads `user.roles`. Anything
 * clever at request time would have to intercept both, and would leave
 * Settings → Users unable to explain why somebody can edit /pro.
 *
 * Which leaves the hard part: a sweep that writes roles onto people can
 * also take away roles it did not give. That has happened here before,
 * and nothing records who held what. So this keeps a ledger — one row
 * per link it creates — and removes a link only when the ledger says it
 * created it. Two things follow, and both matter:
 *
 *   a role ticked by hand is never in the ledger, so no group can take
 *   it away
 *
 *   a role the group wants but the person already holds is not recorded
 *   either, so removing them from the group leaves the tick they had
 *   before it
 *
 * The cost is that the ledger can disagree with reality if somebody
 * unticks a group-granted role by hand. The next sweep puts it back:
 * the group is the statement of intent, and the way to drop the role is
 * to leave the group.
 */

const GROUP_UID = "api::user-group.user-group" as const;
const GRANT_UID = "api::group-grant.group-grant" as const;

type Group = {
  id: number;
  name?: string;
  slug?: string;
  roles?: { id: number; code?: string }[];
  members?: { id: number; email?: string }[];
};

type Grant = {
  id: number;
  user_id: number;
  role_id: number;
  group_slug: string;
};

/** A user and a role, as one map key. */
const linkKey = (userId: number, roleId: number) => `${userId}:${roleId}`;

/**
 * Where Strapi keeps the user↔role links, read off the model rather
 * than assumed. The names are stable in practice, but this module
 * writes to that table directly and a wrong guess would be silent.
 */
const linkTable = (strapi: Core.Strapi) => {
  const meta = strapi.db.metadata.get("admin::user") as {
    attributes: Record<string, any>;
  };

  const joinTable = meta?.attributes?.roles?.joinTable;

  if (!joinTable?.name) {
    throw new Error(
      "Could not find the admin user↔role join table in the model",
    );
  }

  return {
    name: joinTable.name as string,
    user: joinTable.joinColumn.name as string,
    role: joinTable.inverseJoinColumn.name as string,
  };
};

/**
 * Every link that exists today.
 *
 * Read in one go rather than asked per person: a sweep over a dozen
 * groups is otherwise hundreds of round trips for what is a small
 * table.
 */
const existingLinks = async (strapi: Core.Strapi, trx: any) => {
  const table = linkTable(strapi);
  const rows = await strapi.db.connection
    .select(`${table.user} as userId`, `${table.role} as roleId`)
    .from(table.name)
    .transacting(trx);

  return new Set(rows.map((row: any) => linkKey(row.userId, row.roleId)));
};

/** What every group between them says its members should hold. */
const wantedGrants = async (strapi: Core.Strapi) => {
  const groups = (await strapi.db.query(GROUP_UID).findMany({
    populate: ["roles", "members"],
  })) as Group[];

  const wanted = new Map<
    string,
    { userId: number; roleId: number; slug: string }
  >();

  for (const group of groups) {
    const slug = group.slug || `group-${group.id}`;

    for (const member of group.members ?? []) {
      for (const role of group.roles ?? []) {
        // First group to want a link owns it. A person in two groups
        // that both grant /pro - edit keeps the role until they leave
        // both, because the second group still wants it.
        wanted.set(linkKey(member.id, role.id), {
          userId: member.id,
          roleId: role.id,
          slug,
        });
      }
    }
  }

  return wanted;
};

/**
 * Put every group's roles on its members, and take back the ones this
 * module granted that no group asks for any more.
 *
 * Returns what it did, so the caller can log something truthful.
 */
export const applyGroupGrants = async (strapi: Core.Strapi) =>
  // Everything below runs on one transaction, and inside a lifecycle
  // that is the lifecycle's own: raw knex opens its own connection
  // otherwise, and waits for a pool the surrounding write is still
  // holding. On SQLite that is a deadlock, and the error it produces —
  // "Timeout acquiring a connection. The pool is probably full" — says
  // nothing about why.
  strapi.db.transaction(async ({ trx }: any) => {
    const table = linkTable(strapi);
    const wanted = await wantedGrants(strapi);
    const held = await existingLinks(strapi, trx);

    const ledger = (await strapi.db
      .query(GRANT_UID)
      .findMany({ limit: -1 })) as Grant[];

    const ledgerByKey = new Map(
      ledger.map((row) => [linkKey(row.user_id, row.role_id), row]),
    );

    let granted = 0;
    let revoked = 0;
    let adopted = 0;

    for (const [key, want] of wanted) {
      if (held.has(key)) {
        // Already theirs. If this module did not put it there, leave no
        // record of it: whoever ticked it should keep it when the group
        // stops asking.
        if (!ledgerByKey.has(key)) {
          adopted += 1;
        }

        continue;
      }

      await strapi.db
        .connection(table.name)
        .insert({ [table.user]: want.userId, [table.role]: want.roleId })
        .transacting(trx);

      if (!ledgerByKey.has(key)) {
        await strapi.db.query(GRANT_UID).create({
          data: {
            user_id: want.userId,
            role_id: want.roleId,
            group_slug: want.slug,
          },
        });
      }

      granted += 1;
    }

    for (const row of ledger) {
      const key = linkKey(row.user_id, row.role_id);

      if (wanted.has(key)) {
        continue;
      }

      await strapi.db
        .connection(table.name)
        .where({ [table.user]: row.user_id, [table.role]: row.role_id })
        .del()
        .transacting(trx);

      await strapi.db.query(GRANT_UID).delete({ where: { id: row.id } });

      revoked += 1;
    }

    return { granted, revoked, adopted, groups: wanted.size };
  });

/**
 * Called from the group lifecycles and at boot.
 *
 * Never throws at the caller: a group saving is worth more than the
 * grants being a minute stale, and the next sweep fixes it.
 */
export const syncGroupGrants = async (strapi: Core.Strapi) => {
  try {
    const { granted, revoked, adopted } = await applyGroupGrants(strapi);

    if (granted || revoked) {
      strapi.log.info(
        `User groups: granted ${granted} role(s), took back ${revoked}` +
          (adopted ? `, left ${adopted} already held alone` : ""),
      );
    }
  } catch (error) {
    strapi.log.error(
      `Could not apply the user group roles: ${(error as Error).message}`,
    );
  }
};
