import { factories } from "@strapi/strapi";

import { byPath, index, siteFrom, tags } from "../../../engage";

const asNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
};

export default factories.createCoreController(
  "api::engage-page.engage-page",
  () => ({
    /** GET /api/engage-pages/index */
    async index(ctx: any) {
      const { query } = ctx;

      ctx.body = await index(strapi, {
        site: siteFrom(ctx),
        limit: asNumber(query.limit, 12),
        offset: asNumber(query.offset, 0),
        type: query.type || undefined,
        language: query.language || undefined,
        tags: Array.isArray(query.tag)
          ? query.tag
          : query.tag
            ? [query.tag]
            : [],
        includeInactive: query.preview === "true",
      });
    },

    /** GET /api/engage-pages/by-path?path=/engage/… */
    async byPath(ctx: any) {
      if (!ctx.query?.path) {
        return ctx.badRequest("A 'path' query parameter is required");
      }

      const found = await byPath(
        strapi,
        ctx.query.path,
        siteFrom(ctx),
        ctx.query.status === "draft" ? "draft" : "published"
      );

      if (!found) {
        return ctx.notFound(`No engage page at ${ctx.query.path}`);
      }

      ctx.body = { data: found };
    },

    /** GET /api/engage-pages/tags */
    async tags(ctx: any) {
      ctx.body = {
        data: await tags(strapi, siteFrom(ctx), ctx.query?.type || undefined),
      };
    },
  })
);
