import type { Core } from "@strapi/strapi";

import { recordingAs } from "../versions";

/**
 * Publishing a page at a time you choose.
 *
 * An editor sets `publish_at` on the draft and leaves it. A job runs
 * every minute, finds the drafts whose time has come, and publishes
 * them — the same publish the button performs, so the website cache is
 * purged and a version is recorded exactly as it would be by hand.
 *
 * The time is an instruction rather than a property, so it is cleared
 * once acted on. Left set, unpublishing a page later would silently
 * republish it a minute afterwards.
 *
 * Clearing happens *before* the publish, and through the database
 * rather than the document service. Before, so the published row does
 * not carry a schedule that has already fired and leave the page
 * looking Modified the moment it goes live; through the database, so
 * the version middleware does not record a meaningless "Saved" next to
 * every scheduled publish.
 */

const PAGE_UID = "api::page.page" as const;

/** Every minute. Fine enough for a field an editor sets to the hour. */
const SCHEDULE = "* * * * *";

const TASK_NAME = "cms:scheduled-publishing";

/** Shown as the author of the version a scheduled publish records. */
const AUTHOR = "Scheduled";

type Due = { documentId: string; route?: string; title?: string; id: number };

const due = async (strapi: Core.Strapi): Promise<Due[]> =>
  (await strapi.documents(PAGE_UID).findMany({
    status: "draft",
    filters: { publish_at: { $lte: new Date().toISOString() } },
    fields: ["route", "title", "publish_at"],
    limit: 50,
  } as any)) as unknown as Due[];

export const publishDuePages = async (strapi: Core.Strapi) => {
  let pages: Due[];

  try {
    pages = await due(strapi);
  } catch (error) {
    strapi.log.error(
      `Could not look for pages due to publish: ${(error as Error).message}`
    );

    return 0;
  }

  let published = 0;

  for (const page of pages) {
    try {
      // Straight to the row: going through the document service here
      // would record a version for clearing a field nobody set.
      await strapi.db.query(PAGE_UID).update({
        where: { documentId: page.documentId, publishedAt: null },
        data: { publish_at: null },
      });

      await recordingAs(AUTHOR, () =>
        strapi.documents(PAGE_UID).publish({ documentId: page.documentId })
      );

      published += 1;

      strapi.log.info(`Published ${page.route ?? page.documentId} on schedule`);
    } catch (error) {
      // The schedule is gone but the page is not published, so it stays
      // a draft and stays visible as one. Say which page, loudly.
      strapi.log.error(
        `Could not publish ${page.route ?? page.documentId} on schedule: ` +
          (error as Error).message
      );
    }
  }

  return published;
};

/**
 * Nothing here holds a lock. Two Strapi instances would both wake up
 * and both publish, which is harmless — publishing twice lands the same
 * content — but records the version twice. Worth a lock before running
 * more than one instance.
 */
export const registerScheduledPublishing = (strapi: Core.Strapi) => {
  strapi.cron.add({
    [TASK_NAME]: {
      task: async ({ strapi: instance }: { strapi: Core.Strapi }) => {
        await publishDuePages(instance);
      },
      options: SCHEDULE,
    },
  });

  strapi.log.info("Scheduled publishing is on, checking every minute");
};
