/**
 * Route helpers shared by the page lifecycles and the lookup controller.
 *
 * A route is stored exactly as Flask will see it in `request.path`:
 * lowercase, leading slash, no trailing slash, no query string.
 */

export const ROUTE_PATTERN = /^\/[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/;

/**
 * Paths the Flask app owns outright. Flask re-checks this (it knows its own
 * url_map), but failing here gives the editor an instant, specific error
 * instead of one that depends on the website being reachable.
 */
export const RESERVED_PREFIXES = [
  "/admin",
  "/api",
  "/static",
  "/_cms",
  "/account",
  "/pro",
  "/blog",
  "/security",
  "/search",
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

export const isReservedRoute = (route: string): boolean =>
  RESERVED_PREFIXES.some(
    (prefix) => route === prefix || route.startsWith(`${prefix}/`)
  );

export const validateRoute = (route: string): string | null => {
  if (route === "/") {
    return "The homepage is served from the ubuntu.com codebase and cannot be managed here.";
  }

  if (!ROUTE_PATTERN.test(route)) {
    return (
      "Routes must look like /my-page or /section/my-page: lowercase letters, " +
      "numbers and hyphens only, with a leading slash and no trailing slash."
    );
  }

  if (isReservedRoute(route)) {
    return `"${route}" is under a path reserved by the ubuntu.com application.`;
  }

  return null;
};
