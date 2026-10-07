import { factories } from "@strapi/strapi";

import { isSite, type Site } from "../../../sites";
import { normaliseRoute } from "../../../utils/route";

const UID = "api::page.page" as const;

/**
 * Which site is asking, or undefined for "any".
 *
 * The renderer serves four sites from one process and says which one it
 * is on every call. The ubuntu.com app does not, and must keep working,
 * so an absent or unrecognised `site` means no filter rather than no
 * results.
 */
const siteFrom = (ctx: any): Site | undefined => {
  const asked = ctx?.query?.site;

  return isSite(asked) ? asked : undefined;
};

/**
 * Published content is public — it is a public website — but drafts are
 * only readable with the shared preview token, so an unpublished page
 * cannot be pulled out of the CMS by guessing its route.
 */
const resolveStatus = (ctx: any): "published" | "draft" | null => {
  if (ctx.query?.status !== "draft") {
    return "published";
  }

  const expected = process.env.PREVIEW_TOKEN;
  const provided =
    ctx.request?.header?.["x-preview-token"] ?? ctx.query?.preview_token;

  if (!expected || provided !== expected) {
    return null;
  }

  return "draft";
};

export default factories.createCoreController(UID, ({ strapi }) => ({
  /**
   * GET /api/pages/by-route?route=/my-page[&status=draft]
   *
   * The website resolves a request path to a page with a single call, so
   * this returns one document (not a list) or a 404.
   */
  async findByRoute(ctx) {
    const route = normaliseRoute(ctx.query?.route);

    if (!route) {
      return ctx.badRequest("A 'route' query parameter is required");
    }

    const status = resolveStatus(ctx);

    if (!status) {
      return ctx.unauthorized("A valid preview token is required for drafts");
    }

    const page = await (strapi.service(UID) as any).findByRoute(
      route,
      status,
      siteFrom(ctx)
    );

    if (!page) {
      return ctx.notFound(`No page is published at ${route}`);
    }

    // Sanitised without `ctx`, and so without its auth, on purpose.
    //
    // `sanitizeOutput(page, ctx)` hands `ctx.state.auth` to
    // `removeRestrictedRelations`, which drops every populated relation
    // whose target the caller can `find`. This route is `auth: false`, so
    // there is no strategy behind that auth and the check throws for
    // every target — the relation a `vanilla.contact-form` section holds
    // came back as `null` and the form silently did not render. Granting
    // the anonymous role read access cannot fix it either: with no
    // strategy the role is never consulted.
    //
    // Dropping the auth keeps the private-field and non-writable rules
    // and skips only that visitor, which is the right trade for a route
    // whose whole purpose is to hand the website a page to render.
    const sanitised = await strapi.contentAPI.sanitize.output(
      page,
      strapi.contentType(UID)
    );

    return (this as any).transformResponse(sanitised);
  },

  /**
   * GET /api/pages/routes[?status=draft]
   */
  async listRoutes(ctx) {
    const status = resolveStatus(ctx);

    if (!status) {
      return ctx.unauthorized("A valid preview token is required for drafts");
    }

    const routes = await (strapi.service(UID) as any).listRoutes(
      status,
      siteFrom(ctx)
    );

    return { data: routes, meta: { total: routes.length } };
  },
}));
