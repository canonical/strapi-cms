import { factories } from "@strapi/strapi";

import { deepPopulate } from "../../../utils/populate";
import { normaliseRoute } from "../../../utils/route";
import type { Site } from "../../../sites";

const UID = "api::page.page" as const;

/**
 * Narrow a lookup to one site.
 *
 * A page carries a bubble, and the bubble carries the site — a page has
 * no site of its own, because its route is what decides its bubble and
 * so which site it belongs to. One renderer now serves four sites from
 * one Strapi, so "the page at /blog" is no longer a complete question:
 * without this, ubuntu.com and canonical.com would be served each
 * other's pages wherever their route spaces overlap.
 *
 * Asking for no site means asking for any, which is what the ubuntu.com
 * app has always done and keeps doing.
 */
const onSite = (site?: Site) => (site ? { bubble: { site } } : {});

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
