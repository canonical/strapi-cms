/**
 * Route helpers shared by the page lifecycles and the lookup controller.
 *
 * A route is stored exactly as Flask will see it in `request.path`:
 * lowercase, leading slash, no trailing slash, no query string.
 */

export const ROUTE_PATTERN = /^\/[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/;

/**
 * Paths nothing may ever claim: the CMS and the website both need them
 * to keep working, whoever owns the surrounding section.
 */
export const RESERVED_PREFIXES = [
  "/admin",
  "/api",
  "/static",
  "/_cms",
  "/account",
  "/search",
];

/**
 * Paths the Flask app owns, unless a bubble has been set up for them.
 *
 * These are section roots with a lot of hand-written templates behind
 * them. Left blanket-reserved, a bubble could never have a page under
 * its own prefix, which is where its pages are supposed to live.
 *
 * Opening them up is safe because the website decides precedence, not
 * this list: resolve() in webapp/strapi/routing.py tries url rules,
 * redirects and templates before it ever asks the CMS, so a CMS page can
 * only fill a gap — it cannot shadow /pro itself. The checkWithWebsite
 * lifecycle still tells the editor about a collision as they type.
 */
export const BUBBLE_ELIGIBLE_PREFIXES = [
  "/pro",
  "/blog",
  "/security",
  "/credentials",
];

export const normaliseRoute = (value: unknown): string => {
  if (typeof value !== "string") {
    return "";
  }

  // Drop anything an editor may have pasted in from a browser address bar.
  let route = value.trim().split("?")[0].split("#")[0];

  try {
    if (/^https?:\/\//i.test(route)) {
      route = new URL(route).pathname;
    }
  } catch {
    // Not a URL after all; carry on with the raw value.
  }

  route = route.toLowerCase().replace(/\/{2,}/g, "/");

  if (!route.startsWith("/")) {
    route = `/${route}`;
  }

  if (route.length > 1) {
    route = route.replace(/\/+$/, "");
  }

  return route;
};

const isUnder = (route: string, prefix: string) =>
  route === prefix || route.startsWith(`${prefix}/`);

export const isReservedRoute = (
  route: string,
  bubblePrefixes: string[] = []
): boolean => {
  if (RESERVED_PREFIXES.some((prefix) => isUnder(route, prefix))) {
    return true;
  }

  // A section root stays reserved until a bubble claims it. The section
  // root itself is never available either way — /pro is a template.
  return BUBBLE_ELIGIBLE_PREFIXES.some(
    (prefix) =>
      isUnder(route, prefix) &&
      (route === prefix || !bubblePrefixes.includes(prefix))
  );
};

export const validateRoute = (
  route: string,
  bubblePrefixes: string[] = []
): string | null => {
  if (route === "/") {
    return "The homepage is served from the ubuntu.com codebase and cannot be managed here.";
  }

  if (!ROUTE_PATTERN.test(route)) {
    return (
      "Routes must look like /my-page or /section/my-page: lowercase letters, " +
      "numbers and hyphens only, with a leading slash and no trailing slash."
    );
  }

  if (isReservedRoute(route, bubblePrefixes)) {
    return `"${route}" is under a path reserved by the ubuntu.com application.`;
  }

  return null;
};
