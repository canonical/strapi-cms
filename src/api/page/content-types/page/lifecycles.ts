import { errors } from "@strapi/utils";

import { normaliseRoute, validateRoute } from "../../../../utils/route";

const UID = "api::page.page" as const;

const { ApplicationError } = errors;

const websiteUrl = () =>
  (process.env.WEBSITE_URL ?? "http://localhost:8001").replace(/\/+$/, "");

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
  const url = `${websiteUrl()}/_cms/route-check?path=${encodeURIComponent(route)}`;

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
    await fetch(`${websiteUrl()}/_cms/cache/purge`, {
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

const applyRouteRules = async (event: any, isCreate: boolean) => {
  const { data } = event.params;

  if (!data || typeof data.route === "undefined") {
    return;
  }

  const documentId = await resolveDocumentId(event);

  const route = normaliseRoute(data.route);
  const problem = validateRoute(route);

  if (problem) {
    throw new ApplicationError(problem, { route: data.route });
  }

  data.route = route;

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
  },
  async beforeUpdate(event: any) {
    await applyRouteRules(event, false);
  },
  async afterCreate(event: any) {
    await purgeWebsiteCache(event.result?.route);
  },
  async afterUpdate(event: any) {
    await purgeWebsiteCache(event.result?.route);
  },
  async afterDelete(event: any) {
    await purgeWebsiteCache(event.result?.route);
  },
};
