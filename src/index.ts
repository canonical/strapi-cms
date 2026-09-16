import type { Core } from "@strapi/strapi";

import { EXAMPLE_PAGE } from "./seed/example-page";
import { PRO_PAGE } from "./seed/pro-page";

/**
 * Actions the anonymous role needs so ubuntu.com can read published
 * content without anyone having to click through Settings → Roles on a
 * fresh checkout. Nothing here exposes drafts: the lookup controller
 * gates those behind PREVIEW_TOKEN.
 */
const PUBLIC_ACTIONS = [
  "api::page.page.find",
  "api::page.page.findOne",
  "plugin::upload.content-api.find",
  "plugin::upload.content-api.findOne",
];

const grantPublicReadAccess = async (strapi: Core.Strapi) => {
  const publicRole = await strapi.db
    .query("plugin::users-permissions.role")
    .findOne({ where: { type: "public" } });

  if (!publicRole) {
    return;
  }

  for (const action of PUBLIC_ACTIONS) {
    const existing = await strapi.db
      .query("plugin::users-permissions.permission")
      .findOne({ where: { action, role: publicRole.id } });

    if (existing) {
      continue;
    }

    await strapi.db.query("plugin::users-permissions.permission").create({
      data: { action, role: publicRole.id },
    });

    strapi.log.info(`Granted "${action}" to the public role`);
  }
};

/**
 * Pages created on first boot, so a fresh checkout has something to look
 * at and a reference to copy from. Opt-in via SEED_EXAMPLE_PAGE.
 *
 * Seeding is per route rather than "only when the database is empty", so
 * adding a page here brings it into an existing install too. Editors'
 * changes are never overwritten: a route that already exists is skipped.
 */
const SEED_PAGES = [EXAMPLE_PAGE, PRO_PAGE];

const seedExamplePages = async (strapi: Core.Strapi) => {
  if ((process.env.SEED_EXAMPLE_PAGE ?? "false").toLowerCase() !== "true") {
    return;
  }

  for (const seed of SEED_PAGES) {
    const [existing] = await strapi.documents("api::page.page").findMany({
      filters: { route: seed.route },
      fields: ["route"],
      status: "draft",
      limit: 1,
    });

    if (existing) {
      continue;
    }

    const page = await strapi.documents("api::page.page").create({
      data: seed as any,
      status: "published",
    });

    strapi.log.info(`Seeded the page at ${(page as any).route}`);
  }
};

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await grantPublicReadAccess(strapi);

    try {
      await seedExamplePages(strapi);
    } catch (error) {
      // Seeding is a convenience; never let it stop the CMS booting.
      strapi.log.error(
        `Could not seed the example pages: ${(error as Error).message}`
      );
    }
  },
};
