import type { Core } from "@strapi/strapi";

/**
 * Multi-stakeholder approval: a named panel, and everyone on it has to
 * say yes.
 *
 * The single approval this replaces asked one question — has somebody
 * with review permission for this bubble signed the page off. That is
 * the right question for a copy change and the wrong one for a page
 * that legal, security and a product owner all have a view on. Nobody
 * could say who was still owed, and the first person to click Approve
 * closed it for everybody.
 *
 * So the page owner names the panel, and the gate waits for all of it.
 *
 * Being named is itself the permission to approve that one page. That
 * is the part worth being deliberate about: a stakeholder outside the
 * bubble holds no role in it, and requiring one first would mean
 * granting them review over every other page in that bubble just to ask
 * them about this one. Naming them grants nothing else — not editing,
 * not publishing, not sight of any other page — and the four-eyes rule
 * still stands, so the last person to edit the page cannot approve it
 * however they got onto the panel.
 *
 * Each decision records the content fingerprint it was made against, so
 * an edit does not quietly keep an approval that describes an older
 * page. Everyone's approval goes stale together, because everyone was
 * looking at the same page.
 */

export const REVIEWER_UID = "api::page-reviewer.page-reviewer" as const;

export type ReviewerRow = {
  id: number;
  page_document_id: string;
  reviewer_id: number;
  reviewer_name?: string;
  reviewer_email?: string;
  requested_by?: number;
  requested_by_name?: string;
  requested_at?: string;
  decision: "pending" | "approved" | "rejected";
  decided_at?: string;
  note?: string;
  signature?: string;
};

/** Everyone asked to review this page, in the order they were added. */
export const reviewersFor = async (
  strapi: Core.Strapi,
  documentId: string
): Promise<ReviewerRow[]> =>
  (await strapi.db.query(REVIEWER_UID).findMany({
    where: { page_document_id: documentId },
    orderBy: { id: "asc" },
    limit: -1,
  })) as ReviewerRow[];

export type PanelState = {
  /** No panel has been asked for; the page falls back to a single approval. */
  empty: boolean;
  requested: number;
  approved: number;
  rejected: number;
  pending: number;
  /** Approvals given against content that has since changed. */
  stale: number;
  state: "unreviewed" | "approved" | "stale" | "rejected";
  reviewers: ReviewerRow[];
};

/**
 * Where the panel stands, against the page as it is right now.
 *
 * One rejection is enough to stop it: a page somebody has actively said
 * no to should not be publishable because the rest of the panel has not
 * got to it yet.
 */
export const panelState = async (
  strapi: Core.Strapi,
  documentId: string,
  signature: string | null
): Promise<PanelState> => {
  const reviewers = await reviewersFor(strapi, documentId);

  const counts = { approved: 0, rejected: 0, pending: 0, stale: 0 };

  for (const row of reviewers) {
    if (row.decision === "rejected") {
      counts.rejected += 1;
    } else if (row.decision === "approved") {
      // An approval given against different content is not an approval
      // of this one, but it is not a rejection either: it is somebody
      // who has to look again.
      if (signature && row.signature === signature) {
        counts.approved += 1;
      } else {
        counts.stale += 1;
      }
    } else {
      counts.pending += 1;
    }
  }

  let state: PanelState["state"] = "unreviewed";

  if (reviewers.length > 0) {
    if (counts.rejected > 0) {
      state = "rejected";
    } else if (counts.approved === reviewers.length) {
      state = "approved";
    } else if (counts.stale > 0 && counts.pending === 0) {
      state = "stale";
    }
  }

  return {
    empty: reviewers.length === 0,
    requested: reviewers.length,
    ...counts,
    state,
    reviewers,
  };
};

/** Whether this person is on the panel for this page. */
export const isRequestedReviewer = async (
  strapi: Core.Strapi,
  documentId: string,
  userId: number | undefined
): Promise<boolean> => {
  if (!userId) {
    return false;
  }

  const row = await strapi.db.query(REVIEWER_UID).findOne({
    where: { page_document_id: documentId, reviewer_id: userId },
    select: ["id"],
  });

  return Boolean(row);
};

const nameOf = (user: any) =>
  [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim() ||
  user?.email ||
  `User ${user?.id}`;

/**
 * Name the panel for a page.
 *
 * Replaces whatever was there. Anyone still on it keeps the decision
 * they already made — re-sending the same list after adding one person
 * should not wipe three approvals — and anyone dropped is forgotten
 * along with theirs.
 */
export const requestReviews = async (
  strapi: Core.Strapi,
  documentId: string,
  userIds: number[],
  requestedBy: { id?: number; name?: string } | undefined
): Promise<ReviewerRow[]> => {
  const wanted = [...new Set(userIds.filter((id) => Number.isFinite(id)))];

  if (wanted.length === 0) {
    throw new Error("A review needs at least one reviewer.");
  }

  const users = await strapi.db.query("admin::user").findMany({
    where: { id: { $in: wanted } },
    select: ["id", "firstname", "lastname", "email", "isActive"],
  });

  const known = new Map(users.map((user: any) => [user.id, user]));
  const missing = wanted.filter((id) => !known.has(id));

  if (missing.length) {
    throw new Error(`No such user: ${missing.join(", ")}`);
  }

  const existing = await reviewersFor(strapi, documentId);
  const keep = new Set(wanted);

  for (const row of existing) {
    if (!keep.has(row.reviewer_id)) {
      await strapi.db.query(REVIEWER_UID).delete({ where: { id: row.id } });
    }
  }

  const already = new Set(
    existing.filter((row) => keep.has(row.reviewer_id)).map((r) => r.reviewer_id)
  );

  for (const id of wanted) {
    if (already.has(id)) {
      continue;
    }

    const user = known.get(id);

    await strapi.db.query(REVIEWER_UID).create({
      data: {
        page_document_id: documentId,
        reviewer_id: id,
        reviewer_name: nameOf(user),
        reviewer_email: user.email ?? "",
        requested_by: requestedBy?.id ?? null,
        requested_by_name: requestedBy?.name ?? "",
        requested_at: new Date(),
        decision: "pending",
        publishedAt: new Date(),
      },
    });
  }

  return reviewersFor(strapi, documentId);
};

/** Record one person's decision, against the content they saw. */
export const recordDecision = async (
  strapi: Core.Strapi,
  documentId: string,
  userId: number,
  decision: "approved" | "rejected",
  signature: string | null,
  note?: string
): Promise<ReviewerRow | null> => {
  const row = await strapi.db.query(REVIEWER_UID).findOne({
    where: { page_document_id: documentId, reviewer_id: userId },
  });

  if (!row) {
    return null;
  }

  return (await strapi.db.query(REVIEWER_UID).update({
    where: { id: row.id },
    data: {
      decision,
      decided_at: new Date(),
      signature: signature ?? null,
      note: note ? String(note).slice(0, 2000) : null,
    },
  })) as ReviewerRow;
};

/** Cascade: a page that no longer exists has nobody reviewing it. */
export const deleteReviewersFor = async (
  strapi: Core.Strapi,
  documentId: string
) => {
  const rows = await reviewersFor(strapi, documentId);

  for (const row of rows) {
    await strapi.db.query(REVIEWER_UID).delete({ where: { id: row.id } });
  }

  return rows.length;
};

/**
 * People who can be asked, matched on name or email.
 *
 * Deliberately not limited to a bubble: the point of a panel is that it
 * can include somebody who has no role in this part of the site.
 */
export const findPeople = async (
  strapi: Core.Strapi,
  query: string,
  limit = 10
) => {
  const term = String(query ?? "").trim();

  const where: Record<string, unknown> = { isActive: true };

  if (term) {
    where.$or = [
      { firstname: { $containsi: term } },
      { lastname: { $containsi: term } },
      { email: { $containsi: term } },
    ];
  }

  const users = await strapi.db.query("admin::user").findMany({
    where,
    select: ["id", "firstname", "lastname", "email"],
    orderBy: { firstname: "asc" },
    limit,
  });

  return users.map((user: any) => ({
    id: user.id,
    name: nameOf(user),
    email: user.email,
  }));
};
