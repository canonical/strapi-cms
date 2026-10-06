/**
 * The form definitions, in the shape ubuntu.com's form renderer reads.
 *
 * The filename is prefixed so these register before the core router's
 * `/contact-forms/:id`, which would otherwise swallow
 * `/contact-forms/form-data.json` — matching it as a document id and
 * refusing it as a permission the public role does not hold.
 */
export default {
  routes: [
    {
      method: "GET",
      path: "/contact-forms/form-data.json",
      handler: "contact-form.formData",
      config: {
        auth: false,
      },
    },
    {
      method: "GET",
      path: "/contact-forms/:slug/form-data.json",
      handler: "contact-form.formDataBySlug",
      config: {
        auth: false,
      },
    },
  ],
};
