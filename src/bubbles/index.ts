import type { Core } from "@strapi/strapi";

import { REVIEW_ACTION } from "../review";
import { DEFAULT_SITE } from "../sites";

/**
 * Bubbles: which part of the site a page belongs to, and who may edit it.
 *
 * ubuntu.com is organised into bubbles — /pro, /desktop, /server and so
 * on — each looked after by a different group with its own Launchpad
 * team. This maps those teams onto what an editor can see in the CMS.
 *
 * Three pieces, in the order they matter:
 *
 *   a condition   turns "which bubbles is this person in" into a query
 *                 filter, so Strapi's own permission engine does the
 *                 filtering rather than anything bolted on afterwards
 *   bubble roles  one admin role per bubble per capability, each
 *                 carrying that condition on the pages it covers
 *
 * Access is granted on the person, in Settings → Users, by ticking the
 * roles they should have: "/pro - view", "/pro - edit" and so on. That
 * is deliberately all it is — Strapi already stores roles per user, so
 * there is nothing here syncing, deriving or overwriting them, and a
 * tick stays ticked.
 *
 * It does not come from Launchpad. Those teams are org-wide
 * (canonical-website-editors, canonical-web-engineers) and cannot
 * express who looks after /pro as opposed to /desktop.
 *
 * Capabilities are independent rather than a ladder, so "can edit but
 * must not publish" is expressible. Each is its own role, and Strapi
 * unions the permissions of every role somebody holds — which is what
 * lets four roles per bubble cover all sixteen combinations.
 */

const BUBBLE_UID = "api::bubble.bubble" as const;
const PAGE_UID = "api::page.page" as const;

/** Marks the roles this module owns. Nothing else is ever touched. */
const ROLE_PREFIX = "bubble:";

const CONDITION_NAME = "in-my-bubbles";
const CONDITION_ID = `admin::${CONDITION_NAME}`;

const action = (name: string) => `plugin::content-manager.explorer.${name}`;

/**
 * The capabilities a bubble grants, and what each means in Strapi's own
 * vocabulary. One admin role per bubble per entry here.
 *
 * Edit implies read: the content manager cannot open a form it is not
 * allowed to fetch, so an "edit but not view" grant would be a role
 * that silently does nothing.
 */
const CAPABILITIES = [
  { name: "view", actions: [action("read")] },
  {
    name: "edit",
    actions: [action("read"), action("create"), action("update")],
  },
  { name: "publish", actions: [action("publish")] },
  { name: "delete", actions: [action("delete")] },
  // Approving a page for publication. Its own permission, registered in
  // src/review, so a reviewer need not be an editor and the other way
  // round.
  { name: "review", actions: [REVIEW_ACTION] },
  // Owning it. An owner reviews like any reviewer, and is the one whose
  // approval a change cannot go live without — the panel a page names
  // can be anybody, but somebody who looks after this part of the site
  // has to have seen it too. Checked in src/review/reviewers.
  { name: "owner", actions: [REVIEW_ACTION] },
] as const;

type Bubble = {
  id: number;
  name: string;
  /** Which site the bubble's pages belong to; see src/sites. */
  site: string;
  slug: string;
  prefix: string;
};

export const roleCodeFor = (slug: string, capability: string) =>
  `${ROLE_PREFIX}${slug}:${capability}`;

/**
 * The bubble a write is pointing at, whatever shape the relation
 * arrived in — an id, a documentId, or one of Strapi's connect/set
 * payloads. Returns null when the page is being taken out of every
 * bubble, and undefined when the write does not mention it at all.
 */
const relationTarget = (value: unknown): unknown => {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "number" || typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.length ? relationTarget(value[0]) : null;
  }

  if (typeof value === "object") {
    const payload = value as Record<string, any>;

    for (const key of ["connect", "set"]) {
      if (Array.isArray(payload[key])) {
        return payload[key].length ? relationTarget(payload[key][0]) : null;
      }
    }

    return payload.documentId ?? payload.id ?? null;
  }

  return null;
};

export const slugForRelation = async (
  strapi: Core.Strapi,
  value: unknown
): Promise<string | null | undefined> => {
  const target = relationTarget(value);

  if (target === undefined) {
    return undefined;
  }

  if (target === null) {
    return null;
  }

  const where =
    typeof target === "number" || /^\d+$/.test(String(target))
      ? { id: Number(target) }
      : { documentId: String(target) };

  const bubble = await strapi.db.query(BUBBLE_UID).findOne({ where });

  return (bubble as Bubble | null)?.slug ?? null;
};

/**
 * Put a page's bubble back in step with its route.
 *
 * The route decides the bubble, but only writes that carry a route go
 * through the lifecycle that applies it — and pages assigned by hand
 * before that rule existed can disagree with it. This reads what is
 * stored and settles both the relation and its denormalised slug.
 *
 * Written with knex, below the ORM, so repairing a page does not mark
 * it edited: the panel reads a draft newer than its published row as
 * "Modified", and a boot-time repair is not an edit.
 */
export const reconcileBubbleForRoute = async (
  strapi: Core.Strapi,
  id: number | undefined
): Promise<boolean> => {
  if (!id) {
    return false;
  }

  const row = (await strapi.db.query(PAGE_UID).findOne({
    where: { id },
    select: ["id", "route", "bubble_slug", "site"],
    populate: ["bubble"],
  })) as {
    route?: string;
    bubble_slug?: string | null;
    site?: string | null;
    bubble?: { id?: number; slug?: string };
  } | null;

  if (!row?.route) {
    return false;
  }

  // The page's own site is the input here, not the output: it says
  // which of the bubbles matching this route is the right one. A page
  // whose site was never set falls back to the default rather than
  // being silently moved to whichever site happens to claim the prefix.
  const site = row.site ?? DEFAULT_SITE;
  const owner = await bubbleForRoute(strapi, row.route, site);
  const wantedId = owner?.id ?? null;
  const wantedSlug = owner?.slug ?? null;

  if (
    (row.bubble?.id ?? null) === wantedId &&
    (row.bubble_slug ?? null) === wantedSlug &&
    (row.site ?? null) === site
  ) {
    return false;
  }

  const meta = strapi.db.metadata.get(PAGE_UID) as {
    tableName: string;
    attributes: Record<string, { columnName?: string }>;
  };

  const column = meta.attributes.bubble_slug?.columnName ?? "bubble_slug";
  const siteColumn = meta.attributes.site?.columnName ?? "site";

  await strapi.db.connection(meta.tableName).where({ id }).update({
    [column]: wantedSlug,
    [siteColumn]: site,
  });

  // The relation lives in its own table, so it is set there directly
  // for the same reason.
  const link = `${meta.tableName}_bubble_lnk`;

  await strapi.db.connection(link).where({ page_id: id }).del();

  if (wantedId) {
    await strapi.db.connection(link).insert({
      page_id: id,
      bubble_id: wantedId,
    });
  }

  return true;
};

/**
 * Settle every page's bubble against its route.
 *
 * A page whose bubble disagrees with its route is either invisible to
 * the team that owns its prefix, or editable by a team that does not,
 * and nothing about the page says so. Cheap enough to do at every boot.
 */
export const reconcileAllBubbleSlugs = async (strapi: Core.Strapi) => {
  const rows = (await strapi.db.query(PAGE_UID).findMany({
    select: ["id"],
  })) as { id: number }[];

  let repaired = 0;

  for (const row of rows) {
    if (await reconcileBubbleForRoute(strapi, row.id)) {
      repaired += 1;
    }
  }

  if (repaired) {
    strapi.log.info(`Put ${repaired} pages' bubbles back in step with their routes`);
  }
};

const isBubbleRole = (role: { code?: string }) =>
  typeof role?.code === "string" && role.code.startsWith(ROLE_PREFIX);

const allBubbles = async (strapi: Core.Strapi): Promise<Bubble[]> =>
  (await strapi.db.query(BUBBLE_UID).findMany({})) as Bubble[];

/**
 * The bubbles someone can work on, read from the roles they hold.
 *
 * The condition handler is given the admin user and nothing else, so
 * this has to be answerable from the database rather than from the
 * assertion that signed them in — which is why sign-in writes roles.
 */
const bubbleSlugsFor = (user: { roles?: { code?: string }[] }) => [
  ...new Set(
    (user?.roles ?? [])
      .filter(isBubbleRole)
      // bubble:<slug>:<capability>
      .map((role) => (role.code as string).slice(ROLE_PREFIX.length))
      .map((rest) => rest.split(":")[0])
      .filter(Boolean)
  ),
];

/**
 * Register the condition that filters pages to the reader's bubbles.
 *
 * A condition handler returns a query filter, the same way the built-in
 * "Is creator" returns `{ 'createdBy.id': user.id }`. Someone with no
 * bubble roles gets `{ $in: [] }`, which matches nothing — the right
 * default for a permission system.
 *
 * It reads the denormalised `bubble_slug` rather than `bubble.slug`.
 * The list view would cope with either, because there the condition
 * becomes a database filter — but opening one page runs the same rule
 * in memory against the fetched entity, and Strapi does not populate
 * relations for that check. Its own source says so, in collection-types
 * findOne: "if the user has condition that needs populated content,
 * it's not applied because entity don't have relations populated".
 * Through the relation, every single-page read is a 403.
 */
export const registerBubbleCondition = async (strapi: Core.Strapi) => {
  const permission = strapi.service("admin::permission") as any;

  await permission.conditionProvider.registerMany([
    {
      displayName: "In one of my bubbles",
      name: CONDITION_NAME,
      plugin: "admin",
      handler: (user: { roles?: { code?: string }[] }) => ({
        bubble_slug: { $in: bubbleSlugsFor(user) },
      }),
    },
  ]);
};

/**
 * Make sure every bubble has one admin role per capability, each
 * carrying the condition on the actions that capability covers.
 *
 * Idempotent, in the shape of grantPublicReadAccess in src/index.ts, so
 * it is safe on every boot and from the bubble lifecycles. Roles for
 * bubbles that have gone are removed, which is also how the old
 * one-role-per-bubble scheme gets cleaned up.
 */
export const syncBubbleRoles = async (strapi: Core.Strapi) => {
  const roleService = strapi.service("admin::role") as any;
  const bubbles = await allBubbles(strapi);
  const wanted = new Set<string>();

  // Which fields each permission covers. Strapi's permissions are
  // field-level: a permission with no `properties.fields` grants the
  // action on the content type and on none of its fields, which the
  // edit view renders as "No permissions to see this field" on every
  // one of them. Ticking a content type in Strapi's own UI fills this
  // in, so doing it by hand has to as well.
  const fields = (
    strapi.service("admin::content-type") as any
  ).getNestedFields(strapi.contentTypes[PAGE_UID], {
    components: strapi.components,
  });

  // Only some actions are field-scoped — delete and publish are not,
  // and handing them a fields list is meaningless. Read it from the
  // action itself rather than hardcoding which are which.
  const actionProvider = (strapi.service("admin::permission") as any)
    .actionProvider;

  const propertiesFor = (actionId: string) => {
    const definition = actionProvider.get(actionId);
    const applies = definition?.options?.applyToProperties;

    return Array.isArray(applies) && applies.includes("fields")
      ? { fields }
      : {};
  };

  for (const bubble of bubbles) {
    for (const capability of CAPABILITIES) {
      const code = roleCodeFor(bubble.slug, capability.name);
      wanted.add(code);

      // Named after the path rather than the bubble, because that is
      // what a role is about: "/pro - edit" says what it covers without
      // needing to know that /pro is called Ubuntu Pro.
      //
      // The site is part of the name because a prefix is only unique
      // per site: ubuntu.com and canonical.com both have a /ceph, and
      // Strapi refuses two roles with the same name — so without this
      // the second bubble's roles were never created, and nobody could
      // be given access to it.
      const where = `${bubble.prefix} on ${bubble.site}`;
      const name = `${where} - ${capability.name}`;
      const description =
        capability.name === "owner"
          ? `Owns the pages under ${where} (${bubble.name}). ` +
            `A change there cannot be published until one of them has ` +
            `approved it. Granted on the bubble, not here.`
          : `Can ${capability.name} pages under ${where} ` +
            `(${bubble.name}). Granted on the bubble, not here.`;

      let role = await strapi.db
        .query("admin::role")
        .findOne({ where: { code } });

      if (!role) {
        role = await roleService.create({ name, code, description });

        strapi.log.info(`Created the admin role ${code}`);
      } else if (role.name !== name || role.description !== description) {
        // Renaming a bubble, or moving it to another path, should carry
        // through to the roles rather than leaving them stale.
        await strapi.db.query("admin::role").update({
          where: { id: role.id },
          data: { name, description },
        });

        strapi.log.info(`Renamed the admin role ${code} to "${name}"`);
      }

      await roleService.assignPermissions(
        role.id,
        capability.actions.map((name) => ({
          action: name,
          subject: PAGE_UID,
          properties: propertiesFor(name),
          conditions: [CONDITION_ID],
        }))
      );
    }
  }

  // Nothing to prune against. An empty bubble list is far likelier to
  // be a fault — a failed read, a half-finished import — than somebody
  // meaning to remove every bubble at once, and the cost of being wrong
  // is every grant in the CMS. This has happened: the bubbles went, and
  // the next boot took all ten roles and everyone's access with them.
  if (bubbles.length === 0) {
    strapi.log.warn(
      "No bubbles are configured, so the bubble roles were left alone. " +
        "Delete them by hand if that is really what you want."
    );

    return bubbles;
  }

  const stale = (
    await strapi.db.query("admin::role").findMany({})
  ).filter(
    (role: any) => isBubbleRole(role) && !wanted.has(role.code)
  );

  for (const role of stale) {
    // Deleting a role takes it off everyone holding it, and no record
    // is kept of who held what. Worth a person's attention rather than
    // a boot-time sweep.
    const holders = await strapi.db.query("admin::user").count({
      where: { roles: { id: role.id } },
    });

    if (holders > 0) {
      strapi.log.warn(
        `The admin role ${role.code} has no bubble behind it but ${holders} ` +
          `${holders === 1 ? "person holds" : "people hold"} it, so it was ` +
          `kept. Remove it in Settings → Roles once they no longer need it.`
      );

      continue;
    }

    await strapi.db.query("admin::role").delete({ where: { id: role.id } });
    strapi.log.info(`Removed the admin role ${role.code}`);
  }

  return bubbles;
};

/**
 * The bubbles, cached. Consulted on every page write — to un-reserve
 * the prefixes they claim, and to work out which one a route belongs
 * to — and they change about never.
 */
let bubbleCache: { at: number; bubbles: Bubble[] } | null = null;
const PREFIX_TTL = 30_000;

const cachedBubbles = async (strapi: Core.Strapi): Promise<Bubble[]> => {
  if (bubbleCache && Date.now() - bubbleCache.at < PREFIX_TTL) {
    return bubbleCache.bubbles;
  }

  try {
    const bubbles = await allBubbles(strapi);

    bubbleCache = { at: Date.now(), bubbles };

    return bubbles;
  } catch {
    // Before the table exists, or if it cannot be read: nothing is
    // claimed by a bubble, so the reserved list applies as it always did.
    return bubbleCache?.bubbles ?? [];
  }
};

export const bubblePrefixes = async (strapi: Core.Strapi) =>
  (await cachedBubbles(strapi))
    .map((bubble) => bubble.prefix)
    .filter((prefix): prefix is string => typeof prefix === "string");

/**
 * The bubble a route belongs to, or null when it sits outside all of
 * them.
 *
 * This is what decides a page's bubble. Keying access off a field
 * somebody sets by hand, while the site keys off the route, left the
 * two free to disagree — and a page could be edited by one bubble's
 * team while serving under another's prefix, reviewed and published
 * without the second team ever seeing it.
 *
 * The longest matching prefix wins, so a bubble at /pro/enterprise
 * takes precedence over one at /pro for a page beneath it.
 */
/**
 * The bubble a page at `route` belongs to, on `site`.
 *
 * The site is half the question. A prefix is unique per site, not
 * globally, so /ceph/x may match a bubble on ubuntu.com and another on
 * canonical.com; without the site this returned whichever happened to
 * have the longer prefix, which for two equal prefixes was arbitrary.
 *
 * Narrowing to the site first means the longest-prefix rule only ever
 * chooses between bubbles of the same site, which is what it was
 * written for: /pro/dashboard belongs to /pro rather than to /.
 *
 * Passing no site matches across every site. That is for callers who
 * only want to know whether *any* bubble claims a route — the route
 * check the website does — and never for deciding a page's bubble.
 */
export const bubbleForRoute = async (
  strapi: Core.Strapi,
  route: string,
  site?: string
): Promise<Bubble | null> => {
  const owners = (await cachedBubbles(strapi))
    .filter((bubble) => !site || bubble.site === site)
    .filter(
      (bubble) =>
        typeof bubble.prefix === "string" &&
        (route === bubble.prefix || route.startsWith(`${bubble.prefix}/`))
    )
    .sort((a, b) => b.prefix.length - a.prefix.length);

  return owners[0] ?? null;
};

/** The admin role that owns a bubble's pages. */
export const ownerRoleCodeFor = (slug: string) => roleCodeFor(slug, "owner");

/**
 * Everyone who owns the pages in this bubble.
 *
 * Empty when nobody holds the role, which is the case the gate has to
 * be careful with: a bubble with no owners must not become a bubble
 * whose pages can never be published.
 */
export const ownersOfBubble = async (
  strapi: Core.Strapi,
  slug: string | null | undefined
): Promise<{ id: number; email?: string; firstname?: string; lastname?: string }[]> => {
  if (!slug) {
    return [];
  }

  const role = await strapi.db.query("admin::role").findOne({
    where: { code: ownerRoleCodeFor(slug) },
    select: ["id"],
  });

  if (!role) {
    return [];
  }

  return strapi.db.query("admin::user").findMany({
    where: { roles: { id: role.id }, isActive: true },
    select: ["id", "email", "firstname", "lastname"],
  });
};

export const forgetBubblePrefixes = () => {
  bubbleCache = null;
};
