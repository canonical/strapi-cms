import crypto from "crypto";
import path from "path";

import type { Core } from "@strapi/strapi";


/**
 * Signing in to the CMS with an Ubuntu One account.
 *
 * Strapi's own admin SSO is an Enterprise feature and is off on this
 * Community install, so the CMS borrows ubuntu.com's login instead. The
 * website already speaks Ubuntu SSO (OpenID 2.0 against login.ubuntu.com)
 * and already resolves Launchpad team membership, so all this side has to
 * do is ask it who is signed in and believe a signed answer.
 *
 *   GET /ubuntu-sso/login     -> the website's /_cms/sso/start
 *                             <- back here with a signed assertion
 *   GET /ubuntu-sso/callback  -> verify, then start an admin session
 *
 * The assertion authenticates; it does not authorise. An account has to
 * exist here and be active already, so holding an Ubuntu One account is
 * not by itself a way in, and nobody is auto-registered. What someone
 * may edit is whatever roles they have been given in Settings → Users,
 * which nothing here touches.
 *
 * Caveat, deliberately: the session handoff below reaches into
 * @strapi/admin's internals, which are not a public API and may move on
 * upgrade. If they do, the import fails, these routes are not registered
 * and the boot log says so — ordinary email-and-password login is
 * untouched either way. This bridge also does none of what the paid
 * feature does around SSO lock, auto-registration and auditing.
 */

const LOGIN_PATH = "/login";
const CALLBACK_PATH = "/callback";
const STATUS_PATH = "/status";
const ROUTE_PREFIX = "/ubuntu-sso";

/** Where ubuntu.com starts the handshake. */
const WEBSITE_START_PATH = "/_cms/sso/start";

/**
 * The internals borrowed from @strapi/admin to start a session the same
 * way its own SSO does. Typed by hand: the module ships no declarations.
 */
type SessionAuth = {
  REFRESH_COOKIE_NAME: string;
  generateDeviceId: () => string;
  buildSessionMetadataFromContext: (ctx: any) => unknown;
  buildCookieOptionsWithExpiry: (
    type: "refresh" | "session",
    absoluteExpiresAt?: string
  ) => Record<string, unknown>;
  getAccessCookieName: () => string;
  getAccessCookieDomain: () => string | undefined;
  getAccessCookiePath: () => string;
};

/**
 * Resolved through the package's own folder rather than by specifier:
 * @strapi/admin publishes an "exports" map that does not include this
 * file, so a plain require of it is refused before it is ever read.
 */
const SESSION_AUTH_MODULE = "dist/server/shared/utils/session-auth.js";

const loadSessionAuth = (strapi: Core.Strapi): SessionAuth | null => {
  try {
    const root = path.dirname(require.resolve("@strapi/admin/package.json"));

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require(path.join(root, SESSION_AUTH_MODULE));
  } catch (error) {
    strapi.log.error(
      `Could not load ${SESSION_AUTH_MODULE} from @strapi/admin: ` +
        (error as Error).message
    );

    return null;
  }
};

const secret = () => process.env.CMS_SSO_SECRET ?? "";

const websiteUrl = () =>
  (process.env.WEBSITE_URL ?? "").replace(/\/+$/, "");

/**
 * This server's own address, as the browser reached it. Preferred from
 * configuration; ctx.origin is the fallback, and trusting it costs
 * nothing because the website checks the callback against its own
 * allowlist before it will sign anything.
 */
const baseUrl = (strapi: Core.Strapi, ctx: any) => {
  const configured =
    process.env.STRAPI_PUBLIC_URL || strapi.config.get("server.url");

  return String(configured || ctx.origin).replace(/\/+$/, "");
};

const callbackUrl = (strapi: Core.Strapi, ctx: any) =>
  `${baseUrl(strapi, ctx)}${ROUTE_PREFIX}${CALLBACK_PATH}`;

const isEnabled = () => Boolean(secret() && websiteUrl());

type Claims = {
  email: string;
  fullname?: string;
  callback: string;
  exp: number;
};

/**
 * Reads an assertion, or null if it is not one this server issued a
 * request for. Every reason for rejecting is the same to the caller, so
 * a probe learns nothing from which one it hit.
 */
const readAssertion = (
  payload: string,
  signature: string,
  expectedCallback: string
): Claims | null => {
  const expected = crypto
    .createHmac("sha256", secret())
    .update(payload)
    .digest("hex");

  const given = Buffer.from(signature, "utf8");
  const want = Buffer.from(expected, "utf8");

  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) {
    return null;
  }

  let claims: Claims;

  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (typeof claims?.email !== "string" || !claims.email) {
    return null;
  }

  // Short-lived, so an assertion left in a log or browser history is
  // worthless within a couple of minutes.
  if (typeof claims.exp !== "number" || claims.exp * 1000 < Date.now()) {
    return null;
  }

  // Bound to the callback it was issued for, so an assertion meant for
  // another CMS cannot be replayed here.
  if (claims.callback !== expectedCallback) {
    return null;
  }

  return claims;
};

/**
 * Starts an admin session for a user, the same way @strapi/admin's own
 * SSO does: an httpOnly refresh cookie, plus an access cookie the panel
 * reads from JavaScript on its next load.
 */
const startSession = async (
  strapi: Core.Strapi,
  sessionAuth: SessionAuth,
  ctx: any,
  user: { id: number | string }
) => {
  const sessionManager = (strapi as any).sessionManager;

  if (!sessionManager) {
    throw new Error("The session manager is not available");
  }

  const deviceId = sessionAuth.generateDeviceId();

  const { token: refreshToken, absoluteExpiresAt } = await sessionManager(
    "admin"
  ).generateRefreshToken(String(user.id), deviceId, {
    type: "refresh",
    metadata: sessionAuth.buildSessionMetadataFromContext(ctx),
  });

  ctx.cookies.set(
    sessionAuth.REFRESH_COOKIE_NAME,
    refreshToken,
    sessionAuth.buildCookieOptionsWithExpiry("refresh", absoluteExpiresAt)
  );

  const accessResult = await sessionManager("admin").generateAccessToken(
    refreshToken
  );

  if ("error" in accessResult) {
    throw new Error("Could not generate an access token");
  }

  const configuredSecure = strapi.config.get("admin.auth.cookie.secure");
  const isSecure =
    typeof configuredSecure === "boolean"
      ? configuredSecure
      : process.env.NODE_ENV === "production";

  // Readable from JavaScript on purpose: the panel picks the token up
  // from here on its next load. Same resolution as the client's own
  // set/delete, so logout can clear it.
  ctx.cookies.set(sessionAuth.getAccessCookieName(), accessResult.token, {
    httpOnly: false,
    secure: isSecure,
    overwrite: true,
    domain: sessionAuth.getAccessCookieDomain(),
    path: sessionAuth.getAccessCookiePath(),
  });
};

const adminUrl = (strapi: Core.Strapi) =>
  String(strapi.config.get("admin.url") || "/admin").replace(/\/+$/, "");

/** Sends someone back to the login form with something to read. */
const failed = (strapi: Core.Strapi, ctx: any, reason: string) => {
  strapi.log.warn(`Ubuntu SSO sign-in refused: ${reason}`);

  ctx.redirect(
    `${adminUrl(strapi)}/auth/login?error=${encodeURIComponent(
      "Ubuntu single sign-on did not work. Try signing in with your " +
        "email address, or ask an administrator for an account."
    )}`
  );
};

export const registerSsoRoutes = (strapi: Core.Strapi) => {
  if (!isEnabled()) {
    return;
  }

  const sessionAuth = loadSessionAuth(strapi);

  if (!sessionAuth) {
    strapi.log.error(
      "Ubuntu SSO is configured but @strapi/admin's session helpers " +
        "have moved, so the sign-in routes were not registered. Email " +
        "and password login still works."
    );

    return;
  }

  strapi.server.routes({
    type: "admin",
    prefix: ROUTE_PREFIX,
    routes: [
      {
        // Lets the login page decide whether to offer the button,
        // rather than showing one that cannot work.
        method: "GET",
        path: STATUS_PATH,
        handler: async (ctx: any) => {
          ctx.body = { enabled: true };
        },
        config: { auth: false },
      },
      {
        method: "GET",
        path: LOGIN_PATH,
        handler: async (ctx: any) => {
          const callback = callbackUrl(strapi, ctx);

          ctx.redirect(
            `${websiteUrl()}${WEBSITE_START_PATH}` +
              `?callback=${encodeURIComponent(callback)}`
          );
        },
        config: { auth: false },
      },
      {
        method: "GET",
        path: CALLBACK_PATH,
        handler: async (ctx: any) => {
          const { assertion, signature } = ctx.query ?? {};

          if (typeof assertion !== "string" || typeof signature !== "string") {
            return failed(strapi, ctx, "the assertion was missing");
          }

          const claims = readAssertion(
            assertion,
            signature,
            callbackUrl(strapi, ctx)
          );

          if (!claims) {
            return failed(strapi, ctx, "the assertion did not check out");
          }

          const user = await strapi.db.query("admin::user").findOne({
            where: { email: { $eqi: claims.email } },
          });

          // Authentication only: an account has to exist here already.
          if (!user) {
            return failed(
              strapi,
              ctx,
              `${claims.email} has no account on this CMS`
            );
          }

          if (!user.isActive) {
            return failed(
              strapi,
              ctx,
              `${claims.email} is deactivated on this CMS`
            );
          }

          try {
            await startSession(strapi, sessionAuth, ctx, user);
          } catch (error) {
            return failed(strapi, ctx, (error as Error).message);
          }

          strapi.log.info(`Ubuntu SSO signed in ${claims.email}`);

          ctx.redirect(`${adminUrl(strapi)}/`);
        },
        config: { auth: false },
      },
    ],
  } as any);

  strapi.log.info(`Ubuntu SSO sign-in is available at ${ROUTE_PREFIX}/login`);
};
