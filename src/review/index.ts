import type { Core } from "@strapi/strapi";

import {
  comparableContent,
  contentSignature,
  HANDLING_FIELDS,
  sameContent,
} from "../versions";

/**
 * Approval before publishing.
 *
 * Strapi's own Review Workflows is an Enterprise feature and is off on
 * this install, so this is the small version of it: a reviewer approves
 * a page, with comments on the parts that need work, and publishing is
 * refused until they have.
 *
 * An approval covers the page the reviewer actually read, not the page
 * by that name. So approving records a fingerprint of the content, and
 * publishing recomputes it: change anything and the approval no longer
 * matches, and the page needs looking at again.
 *
 *   never reviewed ──▶ approved ──▶ can publish
 *                          │
 *                       an edit
 *                          ▼
 *                   approved, but stale ──▶ refused
 *
 * A fingerprint rather than a flag reset because the two are not the
 * same thing. Strapi's Publish button saves the document and then
 * publishes it, two requests one after the other; anything that clears
 * approval on a save therefore clears it a moment before every publish,
 * and the gate can never be passed. Comparing content has no such
 * ordering problem, and it says something truer besides: re-saving a
 * page without changing it does not need a second approval, and
 * changing it does — whoever pressed the button.
 *
 * The gate lives in the page lifecycle rather than the admin panel, so
 * it holds for the API and any script too. Hiding a button is not a
 * rule.
 */

import {
  deleteReviewersFor,
  ensureOwnerRequest,
  findPeople,
  findRoles,
  mayAnswer,
  panelState,
  recordDecision,
  requestReviews,
  reviewersFor,
} from "./reviewers";

const PAGE_UID = "api::page.page" as const;
const COMMENT_UID = "api::page-comment.page-comment" as const;

/** The permission a bubble's "review" capability carries. */
export const REVIEW_ACTION = "api::page.review";

/** Strapi's code for the role that holds everything. */
const SUPER_ADMIN = "strapi-super-admin";

/** Being able to publish a page is what exempts you from the rule below. */
const PUBLISH_ACTION = "plugin::content-manager.explorer.publish";

const signatureOf = (strapi: Core.Strapi, documentId: string) =>
  contentSignature(strapi, documentId, HANDLING_FIELDS);

const currentUser = (strapi: Core.Strapi) => {
  const user = strapi.requestContext?.get()?.state?.user as
    | { id?: number; firstname?: string; lastname?: string; email?: string }
    | undefined;

  if (!user) {
    return null;
  }

  const name = [user.firstname, user.lastname].filter(Boolean).join(" ");

  return { id: user.id, name: name || user.email || "Someone" };
};

/**
 * Register "review" as a permission of its own.
 *
 * Strapi has no approve action, so one is added here. It then behaves
 * like any other: a bubble role can hold it, and the same bubble
 * condition scopes it to that bubble's pages.
 */
export const registerReviewAction = async (strapi: Core.Strapi) => {
  const permission = strapi.service("admin::permission") as any;

  await permission.actionProvider.registerMany([
    {
      section: "contentTypes",
      displayName: "Review",
      uid: "page.review",
      subjects: [PAGE_UID],
      options: {},
    },
  ]);
};

type ReviewRow = {
  review_status?: string;
  reviewed_by?: string;
  reviewed_at?: Date | string | null;
  reviewed_signature?: string | null;
  route?: string;
};

const readReview = (strapi: Core.Strapi, documentId: string) =>
  strapi.db.query(PAGE_UID).findOne({
    where: { documentId, publishedAt: null },
    select: [
      "review_status",
      "reviewed_by",
      "reviewed_at",
      "reviewed_signature",
      "route",
    ],
  }) as Promise<ReviewRow | null>;

/**
 * Where a page stands, with the approval checked against the content it
 * was given for.
 *
 * `stale` is the case worth naming: somebody approved this page and
 * somebody else has edited it since, so the approval on record no
 * longer describes what would go live.
 */
export const reviewState = async (
  strapi: Core.Strapi,
  documentId: string
): Promise<{
  state: "unreviewed" | "approved" | "stale" | "rejected";
  review: ReviewRow;
}> => {
  const review = (await readReview(strapi, documentId)) ?? {};

  // A named panel answers the question on its own: everybody asked has
  // to have approved the page as it stands. The single review_status
  // below is what a page without a panel still runs on.
  const panel = await panelState(
    strapi,
    documentId,
    await signatureOf(strapi, documentId)
  );

  if (!panel.empty) {
    return { state: panel.state, review };
  }

  if (review.review_status === "rejected") {
    return { state: "rejected", review };
  }

  if (review.review_status !== "approved") {
    return { state: "unreviewed", review };
  }

  const now = await signatureOf(strapi, documentId);

  return {
    state: now && now === review.reviewed_signature ? "approved" : "stale",
    review,
  };
};

/** Page-level fields worth naming in a diff, and what to call them. */
const FIELD_NAMES: Record<string, string> = {
  title: "Title",
  route: "Route",
  seo: "SEO",
  theme: "Theme",
  show_navigation: "Navigation",
  show_footer: "Footer",
  bubble_slug: "Bubble",
};

type Change = {
  kind: "added" | "changed" | "removed";
  /** Where the section sits in the CMS's list, or null for a field. */
  position: number | null;
  what: string;
};

const sectionsOf = (content: Record<string, unknown> | null) =>
  ((content?.sections as Record<string, unknown>[]) ?? []).map(
    (section) => section ?? {}
  );

/** A section named the way the edit form lists it. */
const nameOf = (section: Record<string, unknown>, position: number) => {
  const kind = String(section.__component ?? "").split(".").pop() ?? "section";
  const title = section.title ?? section.title_text ?? "";

  return `${position + 1}. ${kind}${title ? ` — ${title}` : ""}`;
};

/**
 * What the reviewer is being asked to approve, set against what is
 * live.
 *
 * Sections are matched by position, which is what the edit form and a
 * comment's anchor both use. Move a section and this reports the two
 * positions as changed rather than as a move — honest about the page
 * being different there, if not about why.
 *
 * A page that has never been published has nothing to compare against,
 * so every section reads as added: which is true, and is what a
 * reviewer wants to be told the first time.
 */
export const changesSincePublished = async (
  strapi: Core.Strapi,
  documentId: string
): Promise<{ against: "published" | "nothing"; changes: Change[] }> => {
  const [draft, live] = await Promise.all([
    comparableContent(strapi, documentId, "draft"),
    comparableContent(strapi, documentId, "published"),
  ]);

  if (!draft) {
    return { against: "nothing", changes: [] };
  }

  const changes: Change[] = [];
  const drafted = sectionsOf(draft);

  if (!live) {
    return {
      against: "nothing",
      changes: drafted.map((section, position) => ({
        kind: "added" as const,
        position,
        what: nameOf(section, position),
      })),
    };
  }

  for (const [key, label] of Object.entries(FIELD_NAMES)) {
    if (!sameContent(draft[key], live[key])) {
      changes.push({ kind: "changed", position: null, what: label });
    }
  }

  const published = sectionsOf(live);

  for (let position = 0; position < drafted.length; position += 1) {
    const now = drafted[position];
    const then = published[position];

    if (!then) {
      changes.push({ kind: "added", position, what: nameOf(now, position) });
      continue;
    }

    if (!sameContent(now, then)) {
      changes.push({ kind: "changed", position, what: nameOf(now, position) });
    }
  }

  for (let position = drafted.length; position < published.length; position += 1) {
    changes.push({
      kind: "removed",
      position: null,
      what: nameOf(published[position], position),
    });
  }

  return { against: "published", changes };
};

/** Who last saved the page's content, by admin user id. */
const lastEditorOf = async (strapi: Core.Strapi, documentId: string) => {
  const row = (await strapi.db.query(PAGE_UID).findOne({
    where: { documentId, publishedAt: null },
    select: ["id"],
    populate: ["updatedBy"],
  })) as { updatedBy?: { id?: number } } | null;

  return row?.updatedBy?.id ?? null;
};

/**
 * Why this person may not approve this page, or null if they may.
 *
 * Approving your own work is not a review, so whoever last edited a
 * page cannot be the one who signs it off. Without that the gate is an
 * audit trail rather than a second pair of eyes: you save, you approve,
 * you publish, and nothing has been read by anybody else.
 *
 * Two exemptions. A Super Admin, because somebody has to be able to
 * unstick things. And anyone who could publish the page anyway —
 * withholding approval from a person holding the Publish button
 * protects nothing, and a bubble whose only publisher is also its only
 * editor would otherwise deadlock with no way to ever go live.
 *
 * Rejecting your own page is not restricted. Marking your own work as
 * not ready is honest, and stopping it would only be an obstacle.
 */
export const approvalBlock = async (
  strapi: Core.Strapi,
  ctx: any,
  documentId: string
): Promise<string | null> => {
  const user = ctx.state?.user as
    | { id?: number; roles?: { code?: string }[] }
    | undefined;

  if (!user?.id) {
    return "You are not signed in.";
  }

  if ((user.roles ?? []).some((role) => role.code === SUPER_ADMIN)) {
    return null;
  }

  if (ctx.state?.userAbility?.can(PUBLISH_ACTION, PAGE_UID)) {
    return null;
  }

  const lastEditor = await lastEditorOf(strapi, documentId);

  if (lastEditor && lastEditor === user.id) {
    return (
      "You saved this page last, so somebody else has to approve it. " +
      "Ask another reviewer for its bubble to take a look."
    );
  }

  return null;
};

/**
 * Ask the page's owner to look at it, because it has just changed.
 *
 * Wrapped here rather than called straight from the lifecycle because
 * the content fingerprint lives in this module: the request is about a
 * particular version of the page, and a decision already made about
 * that same version is not reopened.
 */
export const requestOwnerReviewFor = async (
  strapi: Core.Strapi,
  documentId: string | undefined
) => {
  if (!documentId) {
    return;
  }

  try {
    const outcome = await ensureOwnerRequest(
      strapi,
      documentId,
      await signatureOf(strapi, documentId),
      currentUser(strapi) ?? undefined
    );

    if (outcome === "asked" || outcome === "reopened") {
      strapi.log.info(
        `Asked the owner of ${documentId} to review it (${outcome})`
      );
    }
  } catch (error) {
    // Never fail a save over this. The gate still refuses to publish
    // without the owner, so the worst case is that the request shows up
    // on the next write rather than this one.
    strapi.log.error(
      `Could not ask the owner of ${documentId} for a review: ` +
        (error as Error).message
    );
  }
};

/**
 * Refuse to publish a page whose current content nobody has approved.
 *
 * Called from the page lifecycle, which sees both halves of a publish:
 * the document service does not update the draft to publish it, it
 * writes a second row with the same documentId and publishedAt set.
 */
export const assertApproved = async (
  strapi: Core.Strapi,
  documentId: string | undefined
) => {
  if (!documentId) {
    return;
  }

  const row = await readReview(strapi, documentId);

  // No draft row means there is nothing being published from.
  if (!row) {
    return;
  }

  const { state } = await reviewState(strapi, documentId);

  if (state === "approved") {
    return;
  }

  const { errors } = require("@strapi/utils");
  const page = row.route ?? "This page";

  const panel = await panelState(
    strapi,
    documentId,
    await signatureOf(strapi, documentId)
  );

  const outstanding: string[] = [];

  if (panel.requested > panel.approved) {
    outstanding.push(
      `${panel.requested - panel.approved} of ${panel.requested} ` +
        `reviewers have not approved it`
    );
  }

  if (panel.ownerRequired && !panel.ownerApproved) {
    outstanding.push(
      `an owner of its bubble has not approved it` +
        (panel.ownerNames.length
          ? ` (${panel.ownerNames.slice(0, 3).join(", ")})`
          : "")
    );
  }

  // The editor gets a sentence; the log gets the numbers behind it.
  // A refusal the panel disagrees with is the hard one to chase, and
  // without this the only trace of it is a 400 with a toast.
  strapi.log.warn(
    `Refused to publish ${page}: state=${state} ` +
      `approved=${panel.totalApproved}/${panel.total} ` +
      `stale=${panel.totalStale} rejected=${panel.rejected} ` +
      `ownerRequired=${panel.ownerRequired} ` +
      `ownerApproved=${panel.ownerApproved}`
  );

  throw new errors.ApplicationError(
    state === "stale"
      ? `${page} has changed since it was approved. Everyone who ` +
        `approved it needs to look at it again before it can be ` +
        `published.`
      : outstanding.length
        ? `${page} cannot be published yet: ${outstanding.join(", and ")}.`
        : `${page} has not been approved yet. A reviewer for its bubble ` +
          `needs to approve it before it can be published.`,
    { review_status: state }
  );
};

/**
 * Write review state without the page looking edited.
 *
 * Straight to the table, below the ORM, because the ORM stamps
 * `updatedAt` on every update and ignores a value passed for it. The
 * panel reads a draft newer than its published row as "Modified", so
 * going through the ORM would mark a page changed for being approved,
 * and the badge would be wrong on every page a reviewer touched.
 *
 * Going below the ORM also skips the page lifecycle, which is right
 * here: a decision is not an edit, and it has no business running route
 * validation or asking ubuntu.com about conflicts.
 *
 * Column names come from Strapi's own metadata rather than being
 * spelled out, so renaming an attribute cannot leave this writing to a
 * column that no longer exists.
 */
const writeReviewState = async (
  strapi: Core.Strapi,
  documentId: string,
  data: Record<string, unknown>
) => {
  const meta = strapi.db.metadata.get(PAGE_UID) as {
    tableName: string;
    attributes: Record<string, { columnName?: string }>;
  };

  const columnOf = (attribute: string) =>
    meta.attributes[attribute]?.columnName ?? attribute;

  const row: Record<string, unknown> = {};

  for (const [attribute, value] of Object.entries(data)) {
    row[columnOf(attribute)] = value instanceof Date ? value.toISOString() : value;
  }

  if (Object.keys(row).length === 0) {
    return;
  }

  await strapi.db
    .connection(meta.tableName)
    .where({ [columnOf("documentId")]: documentId })
    .update(row);
};

const setReview = async (
  strapi: Core.Strapi,
  documentId: string,
  // "pending" is the panel's doing: somebody has decided, and the page
  // is still waiting on the rest of them.
  status: "approved" | "rejected" | "pending",
  // Whoever is signed in, unless the caller is not a request.
  who: { id?: number; name: string } | null = currentUser(strapi)
) => {
  const at = new Date();

  const draft = await strapi.db.query(PAGE_UID).findOne({
    where: { documentId, publishedAt: null },
    select: ["id"],
  });

  if (!draft) {
    return { status, by: who?.name ?? "", at: at.toISOString() };
  }

  // Both rows, so an approval reads the same whichever status you open.
  // Below the ORM, so the page is not marked edited for being decided
  // on, and so the approver does not become its last editor — the rule
  // about who may approve reads that.
  await writeReviewState(strapi, documentId, {
    review_status: status,
    reviewed_by: who?.name ?? "",
    reviewed_at: at,
    // What was approved, so a later edit cannot inherit the approval.
    reviewed_signature:
      status === "approved" ? await signatureOf(strapi, documentId) : null,
  });

  strapi.log.info(`Page ${documentId} ${status} by ${who?.name ?? "someone"}`);

  return { status, by: who?.name ?? "", at: at.toISOString() };
};

/**
 * Record somebody's approval or rejection of a page as it stands.
 *
 * What the approve and reject buttons do once the route has checked
 * the person may: their own decision on the panel, then the page's
 * single status from where the panel as a whole has got to.
 *
 * Exported for the test-data seed, which has no request to come from
 * and passes the person and their roles itself. Going through here
 * rather than writing the status means a seeded page is published past
 * the gate, not around it.
 */
export const decide = async (
  strapi: Core.Strapi,
  documentId: string,
  user: { id?: number; roles?: { code?: string }[] } | undefined,
  verdict: "approved" | "rejected",
  who: { id?: number; name: string } | null,
  note?: string
) => {
  const signature = await signatureOf(strapi, documentId);

  // On a panel, a decision is this person's own. The page's single
  // review_status is written from where the panel as a whole has got
  // to, so the rest of the CMS — the publish gate, the status on the
  // card — reads one thing.
  const mine = await recordDecision(
    strapi,
    documentId,
    user,
    verdict,
    signature,
    who?.name ?? "",
    note
  );

  if (!mine) {
    return { data: await setReview(strapi, documentId, verdict, who) };
  }

  const panel = await panelState(strapi, documentId, signature);

  return {
    data: await setReview(
      strapi,
      documentId,
      panel.state === "approved"
        ? "approved"
        : panel.state === "rejected"
          ? "rejected"
          : "pending",
      who
    ),
    panel,
  };
};

/**
 * Name a page's review panel on somebody's behalf, and set the page
 * waiting on it. The seed's counterpart to POST /:documentId/reviewers.
 */
export const requestReviewsAs = async (
  strapi: Core.Strapi,
  documentId: string,
  wanted: { userIds?: number[]; roleIds?: number[] },
  by: { id?: number; name: string }
) => {
  const reviewers = await requestReviews(strapi, documentId, wanted, by);

  await setReview(strapi, documentId, "pending", by);

  return reviewers;
};

/**
 * Settle the pages that existed before there was a review.
 *
 * Their approval is unrecorded, and unrecorded is not approved, so
 * without this the gate lands on day one and freezes every live page:
 * nobody could republish `/pro` until a reviewer had been through it.
 *
 * A page that is already published was accepted under the rules of the
 * time, so recording it as approved states what is true rather than
 * inventing a decision. Drafts are left alone and go through review
 * like anything else.
 */
export const settleExistingPages = async (strapi: Core.Strapi) => {
  // A published page with no fingerprint on record: either it predates
  // the review entirely, or it predates the fingerprint. Both mean the
  // same thing — it is live, and nobody said so through this feature.
  const published = await strapi.db.query(PAGE_UID).findMany({
    where: {
      publishedAt: { $notNull: true },
      reviewed_signature: { $null: true },
    },
    select: ["documentId"],
  });

  const ids = [...new Set(published.map((page: any) => page.documentId))];

  for (const documentId of ids) {
    const row = await readReview(strapi, documentId);

    await writeReviewState(strapi, documentId, {
      review_status: "approved",
      reviewed_by: row?.reviewed_by || "Published before review existed",
      reviewed_at: row?.reviewed_at ?? new Date(),
      reviewed_signature: await signatureOf(strapi, documentId),
    });
  }

  // Everything else simply has not been through review yet.
  const unreviewed = await strapi.db.query(PAGE_UID).findMany({
    where: { review_status: { $null: true } },
    select: ["documentId"],
  });

  for (const documentId of new Set(
    (unreviewed as { documentId: string }[]).map((row) => row.documentId)
  )) {
    await writeReviewState(strapi, documentId, { review_status: "draft" });
  }

  if (ids.length) {
    strapi.log.info(`Recorded ${ids.length} already-published pages as approved`);
  }
};

/**
 * Take a page's comments with it when it is deleted.
 *
 * A comment points at its page by documentId rather than by a relation,
 * because a page has one row per status and a relation would have to
 * pick one of them. Nothing cascades from a plain column, so the
 * clearing up is done here.
 */
export const deleteReviewPanelFor = deleteReviewersFor;

export const deleteCommentsFor = async (
  strapi: Core.Strapi,
  documentId: string | undefined
) => {
  if (!documentId) {
    return;
  }

  // Another row with the same documentId means the other status is
  // still there, and the page as a whole has not gone.
  const remaining = await strapi.db.query(PAGE_UID).count({
    where: { documentId },
  });

  if (remaining > 0) {
    return;
  }

  const gone = await strapi.db.query(COMMENT_UID).deleteMany({
    where: { page_document_id: documentId },
  });

  if (gone?.count) {
    strapi.log.info(`Removed ${gone.count} review comments with ${documentId}`);
  }
};

/**
 * Clear a page's review when it goes live.
 *
 * The comments and the diff both describe one round of review: what
 * somebody asked to be changed before this went out, and how the draft
 * differed from what was live. Publishing settles both questions. Left
 * on screen afterwards they read as outstanding work when there is
 * none, and the next round starts under the last one's remarks.
 *
 * The diff empties itself — draft and published now say the same thing
 * — so only the comments need removing.
 */
export const clearReviewOnPublish = async (
  strapi: Core.Strapi,
  documentId: string | undefined
) => {
  if (!documentId) {
    return;
  }

  const gone = await strapi.db.query(COMMENT_UID).deleteMany({
    where: { page_document_id: documentId },
  });

  // The panel goes with them. It approved the page that just went live,
  // so leaving it standing would have the next round start with
  // everybody's yes already in — and the page owner names the panel
  // that suits the next change, which need not be the same people.
  const panel = await deleteReviewersFor(strapi, documentId);

  if (gone?.count || panel) {
    strapi.log.info(
      `Cleared ${gone?.count ?? 0} review comments and ${panel} reviewer(s) ` +
        `when ${documentId} was published`
    );
  }
};

/**
 * The review endpoints.
 *
 * Reading the review needs only the ability to see the page; approving,
 * rejecting and commenting need the review permission, checked against
 * the same ability the content manager uses so bubble scoping applies
 * without being reimplemented.
 */
export const registerReviewRoutes = (strapi: Core.Strapi) => {
  const canReview = (ctx: any) =>
    ctx.state?.userAbility?.can(REVIEW_ACTION, PAGE_UID);

  /**
   * Whether this person may act on this page's review.
   *
   * Either they hold review permission for the bubble, or they were
   * named on this page's panel — which is the whole point of naming
   * somebody who has no role in the bubble.
   */
  const mayReview = async (ctx: any, documentId: string) =>
    Boolean(canReview(ctx)) ||
    (await mayAnswer(strapi, documentId, ctx.state?.user));

  /** Whether they may name the panel: the people who can edit the page. */
  const mayRequest = (ctx: any) =>
    Boolean(
      ctx.state?.userAbility?.can(
        "plugin::content-manager.explorer.update",
        PAGE_UID
      )
    );

  const refuse = (ctx: any) =>
    ctx.forbidden(
      "You need review permission for this bubble to do that. A Super " +
        "Admin grants it in Settings → Users."
    );

  strapi.server.routes({
    type: "admin",
    prefix: "/page-review",
    routes: [
      {
        method: "GET",
        path: "/:documentId",
        handler: async (ctx: any) => {
          const { state, review } = await reviewState(
            strapi,
            ctx.params.documentId
          );

          const comments = await strapi.db.query(COMMENT_UID).findMany({
            where: { page_document_id: ctx.params.documentId },
            orderBy: { createdAt: "asc" },
          });

          const diff = await changesSincePublished(
            strapi,
            ctx.params.documentId
          );

          const panel = await panelState(
            strapi,
            ctx.params.documentId,
            await signatureOf(strapi, ctx.params.documentId)
          );

          const allowed = await mayReview(ctx, ctx.params.documentId);
          const me = ctx.state?.user?.id;

          ctx.body = {
            data: {
              state,
              review,
              comments,
              ...diff,
              panel,
              // The fingerprint the approvals are measured against.
              signature: await signatureOf(strapi, ctx.params.documentId),
              // What this person is being asked for, if anything.
              myDecision:
                panel.reviewers.find((row) => row.reviewer_id === me)
                  ?.decision ?? null,
              canRequest: mayRequest(ctx),
              canReview: allowed,
              // Null when they may approve; the reason when they may not.
              approvalBlock: allowed
                ? await approvalBlock(strapi, ctx, ctx.params.documentId)
                : null,
            },
          };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      // Before /:documentId/:decision, which would otherwise match this
      // path with decision = "comments".
      {
        method: "POST",
        path: "/:documentId/comments",
        handler: async (ctx: any) => {
          if (!(await mayReview(ctx, ctx.params.documentId))) {
            return refuse(ctx);
          }

          const { body, section_index, section_label } = ctx.request.body ?? {};

          if (!String(body ?? "").trim()) {
            ctx.badRequest("A comment needs something in it.");
            return;
          }

          const comment = await strapi.db.query(COMMENT_UID).create({
            data: {
              page_document_id: ctx.params.documentId,
              section_index:
                typeof section_index === "number" ? section_index : null,
              section_label: String(section_label ?? "").slice(0, 120),
              body: String(body).slice(0, 2000),
              author: currentUser(strapi)?.name ?? "",
              resolved: false,
              publishedAt: new Date(),
            },
          });

          ctx.created({ data: comment });
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        // Who can be asked. Matched on name or email, across everybody
        // with an active admin account rather than one bubble's roles.
        method: "GET",
        path: "/people/search",
        handler: async (ctx: any) => {
          ctx.body = {
            data: await findPeople(strapi, ctx.query?.q ?? ""),
          };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        // Roles that can be asked. A role is satisfied by any one of
        // its holders, so the count comes back with it.
        method: "GET",
        path: "/roles/search",
        handler: async (ctx: any) => {
          ctx.body = { data: await findRoles(strapi, ctx.query?.q ?? "") };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        // Name the panel. Sending the list again with somebody added
        // keeps the decisions already made by everybody still on it.
        method: "POST",
        path: "/:documentId/reviewers",
        handler: async (ctx: any) => {
          if (!mayRequest(ctx)) {
            return ctx.forbidden(
              "You need edit permission for this page to ask for a review."
            );
          }

          const userIds = (ctx.request.body?.userIds ?? []).map(Number);
          const roleIds = (ctx.request.body?.roleIds ?? []).map(Number);

          if (!userIds.length && !roleIds.length) {
            return ctx.badRequest(
              "Ask at least one person or role to review it."
            );
          }

          try {
            const reviewers = await requestReviews(
              strapi,
              ctx.params.documentId,
              { userIds, roleIds },
              {
                id: ctx.state?.user?.id,
                name: currentUser(strapi)?.name ?? "",
              }
            );

            // Back to pending: a page with a fresh panel is waiting on
            // it, whatever a previous single approval said.
            await setReview(strapi, ctx.params.documentId, "pending");

            ctx.body = { data: reviewers };
          } catch (error) {
            ctx.badRequest((error as Error).message);
          }
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        method: "GET",
        path: "/:documentId/reviewers",
        handler: async (ctx: any) => {
          ctx.body = {
            data: await reviewersFor(strapi, ctx.params.documentId),
          };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        method: "POST",
        path: "/:documentId/:decision",
        handler: async (ctx: any) => {
          const { documentId, decision } = ctx.params;

          if (!(await mayReview(ctx, documentId))) {
            return refuse(ctx);
          }

          if (!["approve", "reject"].includes(decision)) {
            return ctx.badRequest("Decide to approve or reject.");
          }

          if (decision === "approve") {
            const blocked = await approvalBlock(strapi, ctx, documentId);

            if (blocked) {
              return ctx.forbidden(blocked);
            }
          }

          ctx.body = await decide(
            strapi,
            documentId,
            ctx.state?.user,
            decision === "approve" ? "approved" : "rejected",
            currentUser(strapi),
            ctx.request.body?.note
          );
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        method: "PUT",
        path: "/comments/:id",
        handler: async (ctx: any) => {
          if (!canReview(ctx)) {
            return refuse(ctx);
          }

          const comment = await strapi.db.query(COMMENT_UID).update({
            where: { id: Number(ctx.params.id) },
            data: { resolved: Boolean(ctx.request.body?.resolved) },
          });

          ctx.body = { data: comment };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
    ],
  } as any);

  strapi.log.info("Page review is on: publishing needs an approval");
};
