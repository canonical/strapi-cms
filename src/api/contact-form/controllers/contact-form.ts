import { factories } from "@strapi/strapi";

import { allForms, formBySlug, siteFrom } from "../../../forms";

export default factories.createCoreController(
  "api::contact-form.contact-form",
  () => ({
    /** GET /api/contact-forms/form-data.json[?site=] */
    async formData(ctx: any) {
      ctx.body = await allForms(strapi, siteFrom(ctx));
    },

    /** GET /api/contact-forms/:slug/form-data.json[?site=] */
    async formDataBySlug(ctx: any) {
      const site = siteFrom(ctx);
      const found = await formBySlug(strapi, ctx.params.slug, site);

      if (!found) {
        return ctx.notFound(
          `No published contact form "${ctx.params.slug}" for ${site}.`
        );
      }

      ctx.body = found;
    },
  })
);
