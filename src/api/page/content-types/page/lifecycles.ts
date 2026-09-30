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
  deleteCommentsFor,
  deleteReviewPanelFor,
} from "../../../../review";
import { deleteVersionsFor } from "../../../../versions";
import { normaliseRoute, validateRoute } from "../../../../utils/route";

const UID = "api::page.page" as const;

const { ApplicationError } = errors;

/**
 * Which site a route belongs to, through the bubble that owns it.
 *
 * A route outside every bubble has no site of its own, so it falls back
 * to the default — it is nobody's section, and the check it is used for
 * is only about whether the site already serves that path.
 */
const siteForRoute = async (route: string): Promise<Site> => {
  const owner = await bubbleForRoute(strapi, route);

  return isSite(owner?.site) ? owner.site : DEFAULT_SITE;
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
const checkWithWebsite = async (route: string) => {
  const site = await siteForRoute(route);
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
const purgeWebsiteCache = async (route?: string) => {
  const secret = process.env.CACHE_PURGE_SECRET;

  if (!secret) {
    return;
  }

  try {
    const site = await siteForRoute(route ?? "");

    await fetch(`${siteUrl(site)}/_cms/cache/purge`, {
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
const assertRouteIsFree = async (route: string, documentId?: string) => {
  const rows = await strapi.db.query(UID).findMany({
    where: { route },
    select: ["id", "documentId"],
  });

  const clash = rows.find((row: any) => row.documentId !== documentId);

  if (clash) {
    throw new ApplicationError(
      `Another page in the CMS already uses the route ${route}.`,
      { route }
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
const applyBubbleFromRoute = async (data: any, route: string) => {
  const owner = await bubbleForRoute(strapi, route);

  data.bubble = owner ? owner.id : null;
  data.bubble_slug = owner ? owner.slug : null;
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

  // Whoever the route puts it under owns it, whatever the write said.
  await applyBubbleFromRoute(data, route);

  // An update whose document could not be identified (a bulk write, say)
  // is left to Strapi's own unique validation rather than refused here.
  if (isCreate || documentId) {
    await assertRouteIsFree(route, documentId);
  }

  await checkWithWebsite(route);
};

export default {
  async beforeCreate(event: any) {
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
    await purgeWebsiteCache(event.result?.route);
    await reconcileBubbleForRoute(strapi, event.result?.id);

    // A row created with publishedAt set is a publish: the document
    // service does not update the draft, it writes a second row.
    if (event.result?.publishedAt) {
      await clearReviewOnPublish(strapi, event.result?.documentId);
    }
  },
  async afterUpdate(event: any) {
    await purgeWebsiteCache(event.result?.route);
    await reconcileBubbleForRoute(strapi, event.result?.id);
  },
  async afterDelete(event: any) {
    await purgeWebsiteCache(event.result?.route);

    // Neither of these cascades: both point at the page by documentId.
    await deleteCommentsFor(strapi, event.result?.documentId);
    await deleteReviewPanelFor(strapi, event.result?.documentId);
    await deleteVersionsFor(strapi, event.result?.documentId);
  },
};
