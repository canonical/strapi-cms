/**
 * Route-based lookups used by the ubuntu.com Flask app.
 *
 * The filename is prefixed so these register before the core router's
 * `/pages/:documentId`, which would otherwise swallow `/pages/by-route`.
 */
export default {
  routes: [
    {
      method: "GET",
      path: "/pages/by-route",
      handler: "page.findByRoute",
      config: {
        auth: false,
      },
    },
    {
      method: "GET",
      path: "/pages/routes",
      handler: "page.listRoutes",
      config: {
        auth: false,
      },
    },
  ],
};
