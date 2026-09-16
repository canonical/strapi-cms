import { factories } from "@strapi/strapi";

import { deepPopulate } from "../../../utils/populate";
import { normaliseRoute } from "../../../utils/route";

const UID = "api::page.page" as const;

export default factories.createCoreService(UID, ({ strapi }) => ({
  /**
   * The single page served at `route`, with every component, nested
   * component and media field resolved.
   */
  async findByRoute(route: string, status: "published" | "draft" = "published") {
    const normalised = normaliseRoute(route);

    if (!normalised) {
      return null;
    }

    const results = await strapi.documents(UID).findMany({
      filters: { route: normalised },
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
  async listRoutes(status: "published" | "draft" = "published") {
    const results = await strapi.documents(UID).findMany({
      fields: ["route", "title", "updatedAt"],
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
