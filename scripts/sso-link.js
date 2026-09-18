#!/usr/bin/env node
/**
 * Print a one-time Ubuntu SSO sign-in link, for testing locally.
 *
 * The real flow sends you to ubuntu.com and on to login.ubuntu.com, so
 * you can only ever sign in as yourself. That makes bubble access hard
 * to see: your own account is Super Admin, and Super Admin is exempt
 * from every permission condition.
 *
 * This mints the assertion the website would have sent, for any email,
 * so you can open the CMS as somebody else in a private window and see
 * what they would see. What they can do there comes from the access
 * lists on the bubbles, exactly as it would for a real sign-in.
 *
 * Development only. It reads CMS_SSO_SECRET straight out of .env, and
 * anyone who can run it can sign in as anyone.
 *
 *   node scripts/sso-link.js <email>
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const env = (name) => {
  if (process.env[name]) return process.env[name];

  const file = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(file)) return "";

  const line = fs
    .readFileSync(file, "utf8")
    .split("\n")
    .find((entry) => entry.startsWith(`${name}=`));

  return line ? line.slice(name.length + 1).trim() : "";
};

const [email] = process.argv.slice(2);

if (!email) {
  console.error("Usage: node scripts/sso-link.js <email>");
  process.exit(1);
}

const secret = env("CMS_SSO_SECRET");

if (!secret) {
  console.error("CMS_SSO_SECRET is not set; single sign-on is off.");
  process.exit(1);
}

const base = (env("STRAPI_PUBLIC_URL") || "http://localhost:1337").replace(
  /\/+$/,
  ""
);
const callback = `${base}/ubuntu-sso/callback`;

const claims = {
  callback,
  email,
  exp: Math.floor(Date.now() / 1000) + 120,
  fullname: email.split("@")[0],
};

// Compact, key-sorted JSON, matching webapp/strapi/sso.py's _encode.
const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
const signature = crypto
  .createHmac("sha256", secret)
  .update(payload)
  .digest("hex");

const query = new URLSearchParams({ assertion: payload, signature });

console.log(`${callback}?${query}`);
console.log(`\n  as:    ${email}`);
console.log("  valid: 120 seconds");
