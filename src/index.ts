import type { Core } from "@strapi/strapi";

import {
  reconcileAllBubbleSlugs,
  registerBubbleCondition,
  syncBubbleRoles,
} from "./bubbles";
import { syncGroupGrants } from "./groups";
import { registerScheduledPublishing } from "./publishing";
import {
  hideInternalFields,
  placeEngageSections,
  showSiteInPageList,
  placeOwnerWithSettings,
  registerOwnerLabels,
} from "./layout";
import {
  registerReviewAction,
  registerReviewRoutes,
  settleExistingPages,
} from "./review";
import { settleReviewerKinds } from "./review/reviewers";
import { registerSavedComponentRoutes } from "./saved-components";
import { SEED_BUBBLES } from "./seed/bubbles";
import { CONFIDENTIAL_COMPUTING_PAGES } from "./seed/confidential-computing";
import { MLOPS_PAGES } from "./seed/mlops";
import { OBSERVABILITY_PAGES } from "./seed/observability";
import { seedTestData } from "./seed/test-data";
import { settleBubbleSites, settleFormSites } from "./sites";
import { registerSignupRoutes } from "./signup";
import {
  currentVersionIndex,
  registerVersionMiddleware,
  restoreVersion,
  versionContent,
} from "./versions";
import { registerSsoRoutes } from "./sso";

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
const SEED_PAGES = [
  // ubuntu.com
  ...CONFIDENTIAL_COMPUTING_PAGES,
  // canonical.com
  ...MLOPS_PAGES,
  ...OBSERVABILITY_PAGES,
];

const seedExamplePages = async (strapi: Core.Strapi) => {
  if ((process.env.SEED_EXAMPLE_PAGE ?? "false").toLowerCase() !== "true") {
    return;
  }

  // The bubbles come first: a page's bubble is decided by its route,
  // and a route only belongs to a bubble once that bubble exists.
  for (const bubble of SEED_BUBBLES) {
    const seen = await strapi.db
      .query("api::bubble.bubble")
      .findOne({ where: { slug: bubble.slug } });

    if (!seen) {
      await strapi.documents("api::bubble.bubble").create({ data: bubble });
      strapi.log.info(`Seeded the bubble at ${bubble.prefix}`);
    }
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

    // A draft, not published: publishing needs a reviewer's approval,
    // and seeding its way around that would make the gate a decoration.
    const page = await strapi.documents("api::page.page").create({
      data: seed as any,
    });

    strapi.log.info(`Seeded the page at ${(page as any).route}`);
  }
};


/**
 * Admin-authenticated endpoints for the version history.
 *
 * Registered straight on the server rather than as an api/ route: routes
 * under src/api are forced to `content-api`, which authenticates with API
 * tokens rather than the admin session. Registering here keeps them on
 * the admin strategy, so the panel in the edit view can call them with
 * the session the editor already has.
 */
const registerVersionRoutes = (strapi: Core.Strapi) => {
  strapi.server.routes({
    type: "admin",
    prefix: "/page-versions",
    routes: [
      {
        method: "GET",
        path: "/:documentId",
        handler: async (ctx: any) => {
          const versions = await strapi
            .documents("api::page-version.page-version" as any)
            .findMany({
              filters: { page_document_id: ctx.params.documentId },
              fields: [
                "action",
                "author",
                "title",
                "route",
                "content_type",
                "createdAt",
                // Read for the comparison below, then left behind: the
                // panel lists versions, it does not replay them.
                "snapshot",
              ],
              sort: "createdAt:desc",
              limit: 50,
            } as any);

          // Which collection the entry belongs to is recorded on it;
          // the panel need not say. Rows written before engage pages
          // were versioned carry no value and default to pages.
          const uid = versions.find((v: any) => v.content_type)?.content_type;

          const current = await currentVersionIndex(
            strapi,
            ctx.params.documentId,
            versions.map((version: any) => version.snapshot),
            uid
          );

          ctx.body = {
            data: versions.map(
              ({ snapshot, content_type, ...version }: any) => version
            ),
            meta: { current },
          };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        // Two segments, so it does not collide with `/:documentId`
        // above, which would otherwise swallow it.
        method: "GET",
        path: "/:versionId/content",
        handler: async (ctx: any) => {
          const content = await versionContent(strapi, ctx.params.versionId);

          if (!content) {
            ctx.status = 404;
            ctx.body = { error: "That version no longer exists" };
            return;
          }

          ctx.body = { data: content };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        method: "POST",
        path: "/:versionId/restore",
        handler: async (ctx: any) => {
          // `record=false` applies a snapshot as navigation: the page
          // changes but no new history entry is appended.
          const record = ctx.query?.record !== "false";
          const restored = await restoreVersion(strapi, ctx.params.versionId, {
            record,
          });

          if (!restored) {
            ctx.status = 404;
            ctx.body = { error: "That version no longer exists" };
            return;
          }

          ctx.body = { data: { documentId: (restored as any).documentId } };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
    ],
  } as any);
};

export default {
  async register({ strapi }: { strapi: Core.Strapi }) {
    // Snapshot every page write, so edits can be reviewed and rolled back.
    registerVersionMiddleware(strapi);

    // Conditions have to exist before any role can reference one, and
    // roles are read while the admin boots — so this cannot wait for
    // bootstrap.
    await registerBubbleCondition(strapi);

    // The review permission has to exist before any role can hold it,
    // and roles are read while the admin boots.
    await registerReviewAction(strapi);
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await grantPublicReadAccess(strapi);

    try {
      // One admin role per bubble, so a fresh checkout and any bubble
      // added while the server was down are both usable immediately.
      await settleBubbleSites(strapi);
      await settleFormSites(strapi);
      await syncBubbleRoles(strapi);
      await reconcileAllBubbleSlugs(strapi);
    } catch (error) {
      strapi.log.error(
        `Could not sync the bubble roles: ${(error as Error).message}`
      );
    }

    // After the bubble roles, which is what most groups hand out: a
    // group pointing at a role that does not exist yet would grant
    // nothing, and only get picked up on the boot after.
    await syncGroupGrants(strapi);

    registerVersionRoutes(strapi);
    registerSsoRoutes(strapi);
    registerSignupRoutes(strapi);
    registerReviewRoutes(strapi);
    registerSavedComponentRoutes(strapi);

    try {
      // One-off: pages that predate the gate would otherwise be stuck
      // unpublishable, because null is not 'approved'.
      await settleExistingPages(strapi);
      await settleReviewerKinds(strapi);
    } catch (error) {
      strapi.log.error(
        `Could not settle the review status of existing pages: ` +
          (error as Error).message
      );
    }

    try {
      // The schema says these fields are bookkeeping; the stored edit
      // layout does not agree until it is told.
      await hideInternalFields(strapi);
      await placeOwnerWithSettings(strapi);
      await placeEngageSections(strapi);
      await showSiteInPageList(strapi);
      registerOwnerLabels(strapi);
    } catch (error) {
      strapi.log.error(
        `Could not tidy the page edit form: ${(error as Error).message}`
      );
    }

    registerScheduledPublishing(strapi);

    // Before the example pages: those go in per route on any install,
    // and would leave the database not empty for this to find.
    try {
      await seedTestData(strapi);
    } catch (error) {
      strapi.log.error(
        `Could not seed the test data: ${(error as Error).message}`
      );
    }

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
