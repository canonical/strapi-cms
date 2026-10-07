import { errors } from "@strapi/utils";

import {
  bubbleForRoute,
  bubblePrefixes,
  reconcileBubbleForRoute,
} from "../../../../bubbles";
import { DEFAULT_SITE, isSite, siteUrl, type Site } from "../../../../sites";
import {
  assertApproved,
  clearReviewOnPublish,
  requestOwnerReviewFor,
  deleteCommentsFor,
  deleteReviewPanelFor,
} from "../../../../review";
import { deleteVersionsFor } from "../../../../versions";
import { normaliseRoute, validateRoute } from "../../../../utils/route";

const UID = "api::page.page" as const;

const { ApplicationError } = errors;

/**
 * Which site this write leaves the page on.
 *
 * The page carries its own site now, so this is the page's answer and
 * not the bubble's. An update that does not touch the field carries no
 * site, which has to be read from the row as it stands; a create that
 * omits it takes the schema default.
 */
const siteOfPage = async (
  data: any,
  documentId?: string
): Promise<Site> => {
  if (isSite(data?.site)) {
    return data.site;
  }

  if (documentId) {
    const row = (await strapi.db.query(UID).findOne({
      where: { documentId },
      select: ["site"],
    })) as { site?: string } | null;

    if (isSite(row?.site)) {
      return row.site;
    }
  }

  return DEFAULT_SITE;
};

const enforceWebsiteCheck = () =>
  (process.env.ROUTE_CHECK_ENFORCE ?? "true").toLowerCase() !== "false";

/**
 * Ask ubuntu.com whether it can serve this path. The website answers from
 * its own url_map and template tree, so a page cannot be published at a
 * route that a hand-written template or a Flask blueprint already owns —
 * the CMS page would simply never be reached.
 *
 * If the website is unreachable (it usually is not running while someone
 * develops locally) this warns and lets the save through: the CMS should
 * not be unusable because the site is down.
 */
const checkWithWebsite = async (route: string, site: Site) => {
  const url =
    `${siteUrl(site)}/_cms/route-check?path=${encodeURIComponent(route)}`;

  let payload: any;

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }

    payload = await response.json();
  } catch (error) {
    strapi.log.warn(
      `Could not reach ${url} to validate the route "${route}": ${
        (error as Error).message
      }. Saving without the website's conflict check.`
    );
    return;
  }

  if (payload?.available === false) {
    const reason = payload.reason ?? "ubuntu.com already serves this path";

    if (enforceWebsiteCheck()) {
      throw new ApplicationError(`${route} is not available: ${reason}`, {
        route,
        served_by: payload.served_by,
      });
    }

    strapi.log.warn(`${route} conflicts with ubuntu.com: ${reason}`);
  }
};

/**
 * Tell ubuntu.com to drop its cached copy of a route as soon as it
 * changes, so an edit is live without waiting out the cache TTL. Best
 * effort: a failure here must never fail the save.
 */
const purgeWebsiteCache = async (route?: string, site?: Site) => {
  const secret = process.env.CACHE_PURGE_SECRET;

  if (!secret) {
    return;
  }

  try {
    // The caller knows which site the page was on; a purge with no page
    // behind it clears the default.
    const target = isSite(site) ? site : DEFAULT_SITE;

    await fetch(`${siteUrl(target)}/_cms/cache/purge`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cms-secret": secret,
      },
      body: JSON.stringify(route ? { route } : { all: true }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    strapi.log.warn(
      `Could not purge the ubuntu.com cache for "${route ?? "all routes"}": ${
        (error as Error).message
      }`
    );
  }
};

/**
 * Queried through the DB layer rather than the document service, because
 * a published document has a second row with the same documentId: the
 * document service's draft/published filtering would report that row as a
 * different page and refuse every publish.
 */
const assertRouteIsFree = async (
  route: string,
  site: Site,
  documentId?: string
) => {
  const rows = await strapi.db.query(UID).findMany({
    where: { route, site },
    select: ["id", "documentId"],
  });

  const clash = rows.find((row: any) => row.documentId !== documentId);

  if (clash) {
    throw new ApplicationError(
      `Another page on ${site} already uses the route ${route}. ` +
        `Another site may have its own ${route}, but ${site} cannot ` +
        `have two.`,
      { route, site }
    );
  }
};

/**
 * Which document is being written, or undefined for a brand-new one.
 *
 * A page has one row per status, so the uniqueness check has to know
 * which rows belong to the page being saved:
 *
 * - creating a new page passes no documentId, and Strapi assigns one
 *   after this hook, so every existing row with that route is a clash
 * - publishing clones the draft into a published row, and passes the
 *   document's own id, so its own rows are not a clash
 * - updating identifies the row by id, so look the id up
 */
const resolveDocumentId = async (event: any): Promise<string | undefined> => {
  const { data, where } = event.params;

  if (data?.documentId) {
    return data.documentId;
  }

  if (event.params.documentId) {
    return event.params.documentId;
  }

  const id = where?.id;

  if (typeof id !== "number" && typeof id !== "string") {
    return undefined;
  }

  const row = await strapi.db.query(UID).findOne({
    where: { id },
    select: ["documentId"],
  });

  return row?.documentId;
};

/**
 * The route decides which bubble a page belongs to.
 *
 * Both are written together so they cannot disagree. They used to: the
 * bubble was a field somebody picked while the site served the page by
 * its route, and nothing tied the two. A page could be edited by one
 * team, reviewed by that team, published by that team, and land under
 * another team's prefix — who never saw it. Forgetting the field was
 * the other half of the same problem: the page went to no bubble and
 * vanished from the list of the person who had just made it.
 *
 * `bubble_slug` is a copy of the bubble's slug kept on the page because
 * the permission condition has to read a plain column: Strapi evaluates
 * it in memory against the fetched entity, where relations are not
 * populated, so `bubble.slug` is always undefined there.
 */
const applyBubbleFromRoute = async (
  data: any,
  route: string,
  site: Site
) => {
  const owner = await bubbleForRoute(strapi, route, site);

  data.bubble = owner ? owner.id : null;
  data.bubble_slug = owner ? owner.slug : null;
  // Written back so it is always set, including on a create that left
  // it out. It is the page's own answer, not the bubble's — a route in
  // no bubble still belongs to a site.
  data.site = site;
};

/** Strapi's code for the role that holds everything. */
const SUPER_ADMIN = "strapi-super-admin";

/**
 * A page's owner is a Super Admin's to set.
 *
 * Ownership decides whose approval a change needs, so anyone who could
 * reassign it could hand the page to themselves and sign off their own
 * work. That is the one thing the review exists to prevent, which is
 * why this is checked here rather than left to a permission on the
 * field: the lifecycle sees the REST API and any script too, not just
 * the form.
 *
 * Writes with no signed-in user behind them — seeding, migrations, the
 * scheduler — are left alone. They are not somebody escalating.
 */
/**
 * Whether a write actually moves the owner, and where to.
 *
 * The content manager posts back every field it rendered, and an
 * untouched relation arrives as `{connect: [], disconnect: []}`. The
 * first version of this guard read that as "set to nobody", compared it
 * against the owner on record, saw a difference and refused — so saving
 * any other field on the page failed for everybody but a Super Admin.
 *
 * So the question is asked of the payload rather than inferred from a
 * comparison: an empty connect and an empty disconnect is the form
 * handing back what it was given, and nothing to check.
 */
const ownerChange = (
  value: unknown
): { touched: boolean; target: number | null } => {
  if (value === undefined) {
    return { touched: false, target: null };
  }

  if (value === null) {
    return { touched: true, target: null };
  }

  if (typeof value === "number" || typeof value === "string") {
    return { touched: true, target: Number(value) || null };
  }

  if (Array.isArray(value)) {
    return { touched: true, target: value.length ? ownerIdOf(value[0]) : null };
  }

  if (typeof value === "object") {
    const payload = value as Record<string, any>;

    if ("set" in payload) {
      const set = payload.set ?? [];

      return {
        touched: true,
        target: Array.isArray(set) && set.length ? ownerIdOf(set[0]) : null,
      };
    }

    const connect = payload.connect;
    const disconnect = payload.disconnect;

    if (Array.isArray(connect) && connect.length) {
      return { touched: true, target: ownerIdOf(connect[0]) };
    }

    if (Array.isArray(disconnect) && disconnect.length) {
      return { touched: true, target: null };
    }

    if (Array.isArray(connect) || Array.isArray(disconnect)) {
      return { touched: false, target: null };
    }

    return { touched: true, target: payload.id ?? null };
  }

  return { touched: false, target: null };
};

/** The owner on record, when the write says enough to find the page. */
const currentOwnerId = async (event: any): Promise<number | null> => {
  const id = event.params?.where?.id;

  if (!id) {
    return null;
  }

  const row = await strapi.db.query("api::page.page").findOne({
    where: { id },
    select: ["id"],
    populate: ["owner"],
  });

  return (row as any)?.owner?.id ?? null;
};

/**
 * A page's owner is a Super Admin's to set.
 *
 * Ownership decides whose approval a change needs, so anyone who could
 * reassign it could hand the page to themselves and sign off their own
 * work. That is the one thing the review exists to prevent, which is
 * why this is checked here rather than left to a permission on the
 * field: the lifecycle sees the REST API and any script too, not just
 * the form.
 *
 * Writes with no signed-in user behind them — seeding, migrations, the
 * scheduler — are left alone. They are not somebody escalating.
 */
const assertOwnerIsSuperAdmins = async (event: any, isCreate: boolean) => {
  const { data } = event.params;

  if (!data || !("owner" in data)) {
    return;
  }

  const user = strapi.requestContext?.get()?.state?.user as
    | { id?: number; roles?: { code?: string }[] }
    | undefined;

  if (!user?.id) {
    return;
  }

  if ((user.roles ?? []).some((role) => role.code === SUPER_ADMIN)) {
    return;
  }

  const change = ownerChange(data.owner);

  if (!change.touched) {
    return;
  }

  // Re-sending the owner a page already has is not a change either.
  // Only ever a reason to allow, never to refuse.
  if (!isCreate && change.target !== null) {
    if ((await currentOwnerId(event)) === change.target) {
      return;
    }
  }

  throw new ApplicationError(
    "Only a Super Admin can change who owns a page. Ask one to reassign " +
      "it in Settings, or on the page's own form."
  );
};

/** The user a relation write is pointing at, whatever shape it arrived in. */
const ownerIdOf = (value: unknown): number | null => {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string") {
    return Number(value) || null;
  }

  if (Array.isArray(value)) {
    return value.length ? ownerIdOf(value[0]) : null;
  }

  if (typeof value === "object") {
    const payload = value as Record<string, any>;

    for (const key of ["connect", "set"]) {
      if (Array.isArray(payload[key])) {
        return payload[key].length ? ownerIdOf(payload[key][0]) : null;
      }
    }

    return payload.id ?? null;
  }

  return null;
};

const applyRouteRules = async (event: any, isCreate: boolean) => {
  const { data } = event.params;

  if (!data || typeof data.route === "undefined") {
    return;
  }

  const documentId = await resolveDocumentId(event);

  const route = normaliseRoute(data.route);
  // A section root like /pro is reserved until a bubble claims it, so
  // the check needs to know which prefixes bubbles own.
  const problem = validateRoute(route, await bubblePrefixes(strapi));

  if (problem) {
    throw new ApplicationError(problem, { route: data.route });
  }

  data.route = route;

  const site = await siteOfPage(data, documentId);

  // The route and the site together decide the bubble, whatever the
  // write said about it.
  await applyBubbleFromRoute(data, route, site);

  // An update whose document could not be identified (a bulk write, say)
  // is left to Strapi's own unique validation rather than refused here.
  if (isCreate || documentId) {
    await assertRouteIsFree(route, site, documentId);
  }

  await checkWithWebsite(route, site);
};

export default {
  async beforeCreate(event: any) {
    await assertOwnerIsSuperAdmins(event, true);
    await applyRouteRules(event, true);

    // Publishing does not update the draft — it writes a second row
    // with the same documentId and publishedAt set. So the gate has to
    // be here as well as on update, or it never fires for the case it
    // exists for.
    const { data } = event.params;

    if (data?.publishedAt && data?.documentId) {
      await assertApproved(strapi, data.documentId);
    }
  },
  async beforeUpdate(event: any) {
    await assertOwnerIsSuperAdmins(event, false);
    await applyRouteRules(event, false);

    const { data } = event.params;

    // Publishing writes publishedAt. That is the moment to insist on an
    // approval — in the lifecycle, so the API and any script are held to
    // it too, not just the button in the panel.
    if (data?.publishedAt) {
      await assertApproved(strapi, await resolveDocumentId(event));
    }
  },
  async afterCreate(event: any) {
    await purgeWebsiteCache(event.result?.route, event.result?.site);
    await reconcileBubbleForRoute(strapi, event.result?.id);

    // A row created with publishedAt set is a publish: the document
    // service does not update the draft, it writes a second row.
    if (event.result?.publishedAt) {
      await clearReviewOnPublish(strapi, event.result?.documentId);
      return;
    }

    // A new draft is a change like any other: whoever owns it should be
    // asked before it can go live.
    await requestOwnerReviewFor(strapi, event.result?.documentId);
  },
  async afterUpdate(event: any) {
    await purgeWebsiteCache(event.result?.route, event.result?.site);
    await reconcileBubbleForRoute(strapi, event.result?.id);

    // A publish writes a second row rather than updating the draft, so
    // this only ever fires for an edit — which is the thing the owner
    // is being asked about.
    await requestOwnerReviewFor(strapi, event.result?.documentId);
  },
  async afterDelete(event: any) {
    await purgeWebsiteCache(event.result?.route, event.result?.site);

    // Neither of these cascades: both point at the page by documentId.
    await deleteCommentsFor(strapi, event.result?.documentId);
    await deleteReviewPanelFor(strapi, event.result?.documentId);
    await deleteVersionsFor(strapi, event.result?.documentId);
  },
};
