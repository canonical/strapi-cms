import type { Core } from "@strapi/strapi";

import { REVIEW_ACTION } from "../review";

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
] as const;

type Bubble = {
  id: number;
  name: string;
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
 * Put a page's denormalised bubble slug back in step with its relation.
 *
 * The slug is a copy, kept because the permission condition has to read
 * a plain column. A copy can drift, and this one did: a page whose
 * relation said Ceph carried no slug at all, which made it invisible to
 * everyone whose access comes from that bubble, and made the review
 * screen report a change that was not an edit.
 *
 * Setting it from the write only works when the write mentions the
 * relation. This reads what is actually stored, so it is right whatever
 * the write looked like. Written with knex, below the ORM, so it does
 * not set the lifecycle that called it going again.
 */
export const reconcileBubbleSlug = async (
  strapi: Core.Strapi,
  id: number | undefined
): Promise<boolean> => {
  if (!id) {
    return false;
  }

  const row = (await strapi.db.query(PAGE_UID).findOne({
    where: { id },
    select: ["id", "bubble_slug"],
    populate: ["bubble"],
  })) as { bubble_slug?: string | null; bubble?: { slug?: string } } | null;

  if (!row) {
    return false;
  }

  const slug = row.bubble?.slug ?? null;

  if ((row.bubble_slug ?? null) === slug) {
    return false;
  }

  const meta = strapi.db.metadata.get(PAGE_UID) as {
    tableName: string;
    attributes: Record<string, { columnName?: string }>;
  };

  const column = meta.attributes.bubble_slug?.columnName ?? "bubble_slug";

  await strapi.db.connection(meta.tableName).where({ id }).update({
    [column]: slug,
  });

  return true;
};

/**
 * Repair any slug that has already drifted.
 *
 * A page whose copy is out of step is invisible to the bubble that owns
 * it, so this is not cosmetic, and nothing about the page itself says
 * anything is wrong. Cheap enough to do at every boot.
 */
export const reconcileAllBubbleSlugs = async (strapi: Core.Strapi) => {
  const rows = (await strapi.db.query(PAGE_UID).findMany({
    select: ["id"],
  })) as { id: number }[];

  let repaired = 0;

  for (const row of rows) {
    if (await reconcileBubbleSlug(strapi, row.id)) {
      repaired += 1;
    }
  }

  if (repaired) {
    strapi.log.info(`Put ${repaired} page bubble slugs back in step`);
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
      const name = `${bubble.prefix} - ${capability.name}`;
      const description =
        `Can ${capability.name} pages under ${bubble.prefix} ` +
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

  const stale = (
    await strapi.db.query("admin::role").findMany({})
  ).filter(
    (role: any) => isBubbleRole(role) && !wanted.has(role.code)
  );

  for (const role of stale) {
    await strapi.db.query("admin::role").delete({ where: { id: role.id } });
    strapi.log.info(`Removed the admin role ${role.code}`);
  }

  return bubbles;
};

/**
 * Route prefixes that belong to a bubble, so the route rules can stop
 * treating them as reserved. Cached, because it is consulted on every
 * page write and bubbles change about never.
 */
let prefixCache: { at: number; prefixes: string[] } | null = null;
const PREFIX_TTL = 30_000;

export const bubblePrefixes = async (strapi: Core.Strapi) => {
  if (prefixCache && Date.now() - prefixCache.at < PREFIX_TTL) {
    return prefixCache.prefixes;
  }

  try {
    const bubbles = await allBubbles(strapi);
    const prefixes = bubbles
      .map((bubble) => bubble.prefix)
      .filter((prefix): prefix is string => typeof prefix === "string");

    prefixCache = { at: Date.now(), prefixes };

    return prefixes;
  } catch {
    // Before the table exists, or if it cannot be read: nothing is
    // claimed by a bubble, so the reserved list applies as it always did.
    return prefixCache?.prefixes ?? [];
  }
};

export const forgetBubblePrefixes = () => {
  prefixCache = null;
};
