import { factories } from "@strapi/strapi";

import { deepPopulate } from "../../../utils/populate";
import { normaliseRoute } from "../../../utils/route";
import type { Site } from "../../../sites";

const UID = "api::page.page" as const;

/**
 * Narrow a lookup to one site.
 *
 * Reads the page's own `site`, not the bubble's. The two agree — the
 * lifecycle writes the column whenever the page is saved — but the page
 * is the authority: an editor chooses the site, and the bubble is then
 * worked out from the route and that choice together. A page whose
 * route falls outside every bubble still belongs to a site.
 *
 * This matters more than it used to. A route is only unique per site
 * now, so two pages really can share one, and "the page at /blog" is
 * not a complete question without the site.
 *
 * Asking for no site means asking for any, which is what the ubuntu.com
 * app has always done and keeps doing.
 */
const onSite = (site?: Site) => (site ? { site } : {});

export default factories.createCoreService(UID, ({ strapi }) => ({
  /**
   * The single page served at `route`, with every component, nested
   * component and media field resolved.
   */
  async findByRoute(
    route: string,
    status: "published" | "draft" = "published",
    site?: Site
  ) {
    const normalised = normaliseRoute(route);

    if (!normalised) {
      return null;
    }

    const results = await strapi.documents(UID).findMany({
      filters: { route: normalised, ...onSite(site) },
      populate: deepPopulate(strapi, UID) as any,
      status,
      limit: 1,
    });

    return results[0] ?? null;
  },

  /**
   * Every route the CMS owns. The website uses this to warm its cache and
   * to build the sitemap, so it stays deliberately small: no components.
   */
  async listRoutes(
    status: "published" | "draft" = "published",
    site?: Site
  ) {
    const results = await strapi.documents(UID).findMany({
      fields: ["route", "title", "updatedAt"],
      filters: { ...onSite(site) },
      status,
      limit: -1,
      sort: "route:asc",
    });

    return results.map((page: any) => ({
      route: page.route,
      title: page.title,
      updated_at: page.updatedAt,
    }));
  },
}));
