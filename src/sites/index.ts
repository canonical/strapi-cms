import type { Core } from "@strapi/strapi";

/**
 * The sites this CMS publishes to.
 *
 * One Strapi serves both, and their route spaces overlap — /blog, /ceph
 * and /openstack exist on each — so a route on its own does not say
 * which site a page belongs to. A bubble does: it names a section of a
 * particular site, and a page's route decides its bubble.
 *
 * That only holds while no two bubbles claim the same prefix, which is
 * why `assertPrefixIsFree` insists on it. If two sites ever genuinely
 * need a bubble at the same path, this is the assumption to revisit —
 * a page would have to carry its own site at that point.
 */

export const SITES = [
  "ubuntu.com",
  "canonical.com",
  "jp.ubuntu.com",
  "cn.ubuntu.com",
] as const;

export type Site = (typeof SITES)[number];

export const DEFAULT_SITE: Site = "ubuntu.com";

/**
 * Where to reach a site, for the route check and the cache purge.
 *
 * `WEBSITE_URL` stays the address of ubuntu.com so an existing install
 * keeps working unedited; each further site gets its own variable.
 */
const URL_VARIABLES: Record<Site, string[]> = {
  "ubuntu.com": ["UBUNTU_COM_URL", "WEBSITE_URL"],
  "canonical.com": ["CANONICAL_COM_URL"],
  "jp.ubuntu.com": ["JP_UBUNTU_COM_URL"],
  "cn.ubuntu.com": ["CN_UBUNTU_COM_URL"],
};

/**
 * Where each site is when nothing says otherwise.
 *
 * One renderer serves all four, so these differ only by host — it reads
 * the Host header to decide which site is being asked for. The
 * ubuntu.com fallback stays on 8001 because an existing checkout runs
 * its own Flask app there and expects to keep being the one asked.
 */
const FALLBACKS: Record<Site, string> = {
  "ubuntu.com": "http://localhost:8001",
  "canonical.com": "http://localhost:8002",
  "jp.ubuntu.com": "http://localhost:8067",
  "cn.ubuntu.com": "http://localhost:8067",
};

export const isSite = (value: unknown): value is Site =>
  typeof value === "string" && (SITES as readonly string[]).includes(value);

export const siteUrl = (site: Site): string => {
  for (const variable of URL_VARIABLES[site] ?? []) {
    const value = process.env[variable];

    if (value) {
      return value.replace(/\/+$/, "");
    }
  }

  return FALLBACKS[site];
};

/**
 * A prefix belongs to one bubble *per site*.
 *
 * The same section can exist on more than one website — /ceph is a
 * section of ubuntu.com and of canonical.com — so the prefix alone no
 * longer names a bubble. The pair does.
 *
 * What follows from that: a route is no longer enough to work out which
 * bubble a page is in, because two bubbles may match it. The page says
 * which site it is for, and the pair decides. See the page lifecycle.
 */
export const assertPrefixIsFree = async (
  strapi: Core.Strapi,
  prefix: string,
  site: string,
  documentId?: string
) => {
  const rows = (await strapi.db.query("api::bubble.bubble").findMany({
    where: { prefix, site },
    select: ["documentId", "prefix", "site"],
  })) as { documentId: string; prefix: string; site: string }[];

  const clash = rows.find((row) => row.documentId !== documentId);

  if (!clash) {
    return;
  }

  const { errors } = require("@strapi/utils");

  throw new errors.ApplicationError(
    `A bubble on ${site} already covers ${prefix}. One bubble per ` +
      `prefix per site — another site may have its own ${prefix}, but ` +
      `${site} cannot have two.`,
    { prefix, site }
  );
};

/**
 * Give a site to the bubbles that predate the field.
 *
 * A schema default only reaches rows written after it, so bubbles made
 * before this existed carry nothing — and a bubble with no site cannot
 * say which website its pages are checked against. They were all
 * ubuntu.com when there was only one site to be.
 */
export const settleBubbleSites = async (strapi: Core.Strapi) => {
  const rows = (await strapi.db.query("api::bubble.bubble").findMany({
    where: { site: { $null: true } },
    select: ["id", "prefix"],
  })) as { id: number; prefix: string }[];

  if (rows.length === 0) {
    return;
  }

  const meta = strapi.db.metadata.get("api::bubble.bubble") as {
    tableName: string;
    attributes: Record<string, { columnName?: string }>;
  };

  const column = meta.attributes.site?.columnName ?? "site";

  for (const row of rows) {
    await strapi.db
      .connection(meta.tableName)
      .where({ id: row.id })
      .update({ [column]: DEFAULT_SITE });
  }

  strapi.log.info(
    `Recorded ${rows.length} bubbles as belonging to ${DEFAULT_SITE}`
  );
};

/**
 * The same, for contact forms.
 *
 * A form written before the field existed has no site, and the
 * endpoints match on one — so without this a form that used to be
 * served would quietly stop being, which is a worse failure than a
 * wrong answer because nothing reports it.
 */
export const settleFormSites = async (strapi: Core.Strapi) => {
  const uid = "api::contact-form.contact-form";

  const rows = (await strapi.db.query(uid).findMany({
    where: { site: { $null: true } },
    select: ["id", "slug"],
  })) as { id: number; slug: string }[];

  if (rows.length === 0) {
    return;
  }

  const meta = strapi.db.metadata.get(uid) as {
    tableName: string;
    attributes: Record<string, { columnName?: string }>;
  };

  const column = meta.attributes.site?.columnName ?? "site";

  for (const row of rows) {
    await strapi.db
      .connection(meta.tableName)
      .where({ id: row.id })
      .update({ [column]: DEFAULT_SITE });
  }

  strapi.log.info(
    `Recorded ${rows.length} contact form(s) as belonging to ${DEFAULT_SITE}`
  );
};
