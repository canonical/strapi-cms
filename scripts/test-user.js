#!/usr/bin/env node
/**
 * Create an active CMS account for testing, and print a sign-in link.
 *
 * The normal way to add somebody is Settings → Users → Invite new user,
 * which creates the account *inactive* and emails them a registration
 * link to set a password. Locally that email goes nowhere, and with
 * Ubuntu One sign-in there is no password to set anyway — so this skips
 * straight to the end: create the account, mark it active, hand back a
 * link that signs in as them.
 *
 * Development only. It signs in as a Super Admin using CMS_SSO_SECRET
 * out of .env, so anyone who can run it can do anything.
 *
 *   node scripts/test-user.js <new-email> [role name ...]
 *
 * Role names are what you see in Settings → Users, so quote the ones
 * with spaces:
 *
 *   node scripts/test-user.js editor@canonical.com "/pro - view" "/pro - edit"
 *
 * With no roles given it uses Author, which grants nothing on pages —
 * the least-privilege starting point for checking a bubble boundary.
 * Pass --as <email> to act as a Super Admin other than the default.
 */
const { execFileSync } = require("child_process");
const path = require("path");

const argv = process.argv.slice(2);
const asAt = argv.indexOf("--as");
const adminEmail =
  asAt === -1 ? "shahir.kazi@canonical.com" : argv[asAt + 1];

if (asAt !== -1) {
  argv.splice(asAt, 2);
}

const [email, ...roleNames] = argv;

if (!email) {
  console.error(
    "Usage: node scripts/test-user.js <new-email> [role name ...]"
  );
  console.error('   eg: node scripts/test-user.js e@x.com "/pro - view"');
  process.exit(1);
}

const linkFor = (who) =>
  execFileSync("node", [path.join(__dirname, "sso-link.js"), who], {
    encoding: "utf8",
  })
    .split("\n")[0]
    .trim();

/** Sign in as the Super Admin and keep the bearer token. */
const tokenFor = async (who) => {
  const response = await fetch(linkFor(who), { redirect: "manual" });
  const cookies = response.headers.getSetCookie?.() ?? [];
  const jwt = cookies.find((c) => c.startsWith("jwtToken="));

  if (!jwt) {
    throw new Error(
      `Could not sign in as ${who}. Is that an active Super Admin on this CMS?`
    );
  }

  return decodeURIComponent(jwt.split("=")[1].split(";")[0]);
};

const call = async (token, url, method, body) => {
  const response = await fetch(`http://localhost:1337${url}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();

  return { status: response.status, body: text ? JSON.parse(text) : {} };
};

(async () => {
  const token = await tokenFor(adminEmail);

  const [firstname] = email.split("@");

  // Strapi will not create an account with no role at all, so fall back
  // to Author: it is the weakest built-in and grants nothing on pages.
  const wanted = roleNames.length ? roleNames : ["Author"];

  const { body: roleList } = await call(token, "/admin/roles", "GET");
  const byName = new Map(
    (roleList.data ?? []).map((role) => [role.name, role.id])
  );

  const missing = wanted.filter((name) => !byName.has(name));

  if (missing.length) {
    console.error(`No such role: ${missing.join(", ")}`);
    console.error(`\nRoles on this CMS:`);

    for (const name of byName.keys()) {
      console.error(`  ${name}`);
    }

    process.exit(1);
  }

  const created = await call(token, "/admin/users", "POST", {
    email,
    firstname,
    lastname: "Test",
    roles: wanted.map((name) => byName.get(name)),
  });

  if (created.status >= 400) {
    console.error(`Could not create ${email}:`);
    console.error(JSON.stringify(created.body, null, 2));
    process.exit(1);
  }

  const id = created.body.data.id;

  // Invited accounts start inactive, waiting on a password that Ubuntu
  // One sign-in will never set. Activating is what makes them usable.
  const activated = await call(token, `/admin/users/${id}`, "PUT", {
    isActive: true,
  });

  if (activated.status >= 400) {
    console.error(`Created ${email} (id ${id}) but could not activate them:`);
    console.error(JSON.stringify(activated.body, null, 2));
    process.exit(1);
  }

  console.log(`Created and activated ${email} (id ${id}).`);
  console.log(`  roles: ${wanted.join(", ")}`);
  console.log("\nOpen this in a private window to sign in as them:\n");
  console.log(`  ${linkFor(email)}`);
  console.log("\nIt is valid for 120 seconds. For another:\n");
  console.log(`  node scripts/sso-link.js ${email}`);
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
