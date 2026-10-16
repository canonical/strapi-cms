import type { Core } from "@strapi/strapi";

/**
 * Letting people make their own account, with nothing attached to it.
 *
 * Strapi has no self-registration: /auth/register needs an invitation
 * token, so without one its form can never submit. That leaves no way
 * for somebody to get an account of their own — which is what stops
 * them being granted a bubble, since a grant needs an account to
 * attach to.
 *
 * So this creates the account and nothing else. Every signup lands in
 * one role holding zero permissions: they can sign in, see an empty
 * panel, and wait for a Super Admin to tick something in Settings →
 * Users. Nothing here can grant access, and the role is decided on this
 * side, so the request cannot ask for a better one.
 *
 * It is off unless SIGNUP_EMAIL_DOMAINS names the domains allowed to
 * use it — "canonical.com" or "canonical.com,ubuntu.com". Unset, the
 * routes are not registered and the admin panel does not offer signing
 * up, the same way the Ubuntu One bridge gates on CMS_SSO_SECRET.
 */

/** Held by every self-made account; deliberately has no permissions. */
const NO_ACCESS_CODE = "signup:no-access";
const NO_ACCESS_NAME = "No access";

const ROUTE_PREFIX = "/self-signup";

const allowedDomains = () =>
  (process.env.SIGNUP_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean);

const isEnabled = () => allowedDomains().length > 0;

const domainOf = (email: string) => email.split("@")[1]?.toLowerCase() ?? "";

/**
 * Strapi's own rules, from validation/common-validators: at least eight
 * characters, under 73 bytes, with a lowercase letter, an uppercase
 * letter and a digit. Repeated rather than imported because that module
 * is a yup schema meant for its own controllers, and a plain string
 * back is what this needs.
 */
export const passwordProblem = (password: unknown): string | null => {
  if (typeof password !== "string" || password.length < 8) {
    return "Your password needs to be at least 8 characters.";
  }

  if (new TextEncoder().encode(password).length > 72) {
    return "That password is too long.";
  }

  if (!/[a-z]/.test(password)) {
    return "Your password needs a lowercase letter.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Your password needs an uppercase letter.";
  }

  if (!/\d/.test(password)) {
    return "Your password needs a number.";
  }

  return null;
};

/** The permission-free role every signup gets, created on first use. */
export const noAccessRole = async (strapi: Core.Strapi) => {
  const existing = await strapi.db
    .query("admin::role")
    .findOne({ where: { code: NO_ACCESS_CODE } });

  if (existing) {
    return existing;
  }

  const role = await (strapi.service("admin::role") as any).create({
    name: NO_ACCESS_NAME,
    code: NO_ACCESS_CODE,
    description:
      "Can sign in and nothing else. Given to accounts people make " +
      "themselves; a Super Admin grants the rest in Settings → Users.",
  });

  strapi.log.info(`Created the admin role ${NO_ACCESS_CODE}`);

  return role;
};

export const registerSignupRoutes = (strapi: Core.Strapi) => {
  if (!isEnabled()) {
    return;
  }

  strapi.server.routes({
    type: "admin",
    prefix: ROUTE_PREFIX,
    routes: [
      {
        // Lets the login page decide whether to offer signing up.
        method: "GET",
        path: "/status",
        handler: async (ctx: any) => {
          ctx.body = { enabled: true, domains: allowedDomains() };
        },
        config: { auth: false },
      },
      {
        method: "POST",
        path: "/",
        handler: async (ctx: any) => {
          const { email, firstname, lastname, password } =
            ctx.request.body ?? {};

          const address = String(email ?? "")
            .trim()
            .toLowerCase();

          if (!address.includes("@")) {
            ctx.badRequest("That does not look like an email address.");
            return;
          }

          if (!allowedDomains().includes(domainOf(address))) {
            ctx.badRequest(
              `Accounts here are for ${allowedDomains().join(" and ")} ` +
                "addresses."
            );
            return;
          }

          if (!String(firstname ?? "").trim()) {
            ctx.badRequest("Please give a first name.");
            return;
          }

          const problem = passwordProblem(password);

          if (problem) {
            ctx.badRequest(problem);
            return;
          }

          const taken = await strapi.db.query("admin::user").findOne({
            where: { email: { $eqi: address } },
          });

          if (taken) {
            // Deliberately the same answer whether the address is taken
            // or merely invited: this endpoint is unauthenticated, and
            // it should not report who already has an account.
            ctx.badRequest(
              "That address cannot be used to make an account. If it is " +
                "yours, try signing in instead."
            );
            return;
          }

          const role = await noAccessRole(strapi);

          // The role is fixed here, never read from the request, so a
          // signup cannot ask for anything better than nothing.
          const user = await (strapi.service("admin::user") as any).create({
            email: address,
            firstname: String(firstname).trim(),
            lastname: String(lastname ?? "").trim(),
            password,
            roles: [role.id],
            isActive: true,
            registrationToken: null,
          });

          strapi.log.info(`Self-signup created the account ${address}`);

          ctx.created({ data: { email: user.email } });
        },
        config: { auth: false },
      },
    ],
  } as any);

  strapi.log.info(
    `Self-signup is open to ${allowedDomains().join(", ")} addresses`
  );
};
