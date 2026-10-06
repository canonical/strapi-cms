/**
 * What ubuntu.com's engage views ask for.
 *
 * The filename is prefixed so these register before the core router's
 * `/engage-pages/:id`, which would otherwise swallow them — matching
 * the path as a document id and refusing it as a permission the public
 * role does not hold.
 */
export default {
  routes: [
    {
      method: "GET",
      path: "/engage-pages/index",
      handler: "engage-page.index",
      config: { auth: false },
    },
    {
      method: "GET",
      path: "/engage-pages/by-path",
      handler: "engage-page.byPath",
      config: { auth: false },
    },
    {
      method: "GET",
      path: "/engage-pages/tags",
      handler: "engage-page.tags",
      config: { auth: false },
    },
  ],
};
