import type { Core } from "@strapi/strapi";

import { ownerRoleCodeFor, ownersOfBubble } from "../bubbles";

/**
 * What a page's publication is waiting on.
 *
 * Three kinds of thing, and the difference between them is the whole
 * design:
 *
 *   a person   named on the page. Being named is itself the permission
 *              to approve it, so a stakeholder with no role in the
 *              bubble — legal, security — can be asked about one page
 *              without being granted review over every other.
 *
 *   a role     named on the page, satisfied by any one of its holders.
 *              "someone from /pro - review" rather than a person who
 *              might be on holiday.
 *
 *   an owner   not named at all. Whoever holds the bubble's owner role
 *              looks after that part of the site, and a change there
 *              cannot go live until one of them has seen it, whatever
 *              panel the page names.
 *
 * Every named thing has to be satisfied; the owner requirement is one
 * approval from the owners between them. That asymmetry is deliberate:
 * a panel is a list of people whose sign-off was specifically wanted,
 * and ownership is a standing responsibility held by a group.
 *
 * Each decision records the content fingerprint it was made against, so
 * an edit does not quietly keep an approval that describes an older
 * page. Everyone's approval goes stale together, because everyone was
 * looking at the same page.
 */

export const REVIEWER_UID = "api::page-reviewer.page-reviewer" as const;
const PAGE_UID = "api::page.page" as const;

export type ReviewerKind = "user" | "role" | "owner";

export type ReviewerRow = {
  id: number;
  page_document_id: string;
  reviewer_kind: ReviewerKind;
  reviewer_id?: number;
  reviewer_name?: string;
  reviewer_email?: string;
  role_id?: number;
  role_code?: string;
  role_name?: string;
  requested_by?: number;
  requested_by_name?: string;
  requested_at?: string;
  decision: "pending" | "approved" | "rejected";
  decided_by?: number;
  decided_by_name?: string;
  decided_at?: string;
  note?: string;
  signature?: string;
  /**
   * Whether this decision was given against the content as it stands.
   * Added by `panelState`, which is the only thing that knows what the
   * page says right now.
   */
  current?: boolean;
};

const nameOf = (user: any) =>
  [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim() ||
  user?.email ||
  `User ${user?.id}`;

/** Everything this page is waiting on, in the order it was added. */
export const reviewersFor = async (
  strapi: Core.Strapi,
  documentId: string
): Promise<ReviewerRow[]> =>
  (await strapi.db.query(REVIEWER_UID).findMany({
    where: { page_document_id: documentId },
    orderBy: { id: "asc" },
  })) as ReviewerRow[];

/**
 * Who owns this page, and where that came from.
 *
 * A page can name its own owner, which only a Super Admin can set. When
 * it does, that person is the one whose approval the change needs —
 * naming an owner for a page would mean little if the bubble's owners
 * could sign it off instead. When it does not, the bubble's owner role
 * stands in, so a section still has somebody answerable for it without
 * every page having to say so.
 */
const ownersOfPage = async (strapi: Core.Strapi, documentId: string) => {
  const page = (await strapi.db.query(PAGE_UID).findOne({
    where: { documentId, publishedAt: null },
    select: ["id", "bubble_slug"],
    populate: ["owner"],
  })) as { bubble_slug?: string | null; owner?: any } | null;

  if (page?.owner?.id) {
    return { owners: [page.owner], source: "page" as const };
  }

  return {
    owners: await ownersOfBubble(strapi, page?.bubble_slug ?? null),
    source: "bubble" as const,
  };
};

/** Which bubble a page belongs to, by slug. */
const bubbleOf = async (strapi: Core.Strapi, documentId: string) => {
  const page = (await strapi.db.query(PAGE_UID).findOne({
    where: { documentId, publishedAt: null },
    select: ["id", "bubble_slug"],
  })) as { bubble_slug?: string | null } | null;

  return page?.bubble_slug ?? null;
};

/** The role codes a person holds. */
const roleCodesOf = (user: any): string[] =>
  (user?.roles ?? []).map((role: any) => role?.code).filter(Boolean);

export type PanelState = {
  /** Nothing named, and no owners to satisfy either. */
  empty: boolean;
  /**
   * The named reviewers, and how they have answered. These deliberately
   * leave the owner out: the owner is not somebody a person asked, and
   * the publish gate reports the two separately so it can say which is
   * outstanding.
   *
   * Anything showing a person where the page stands wants `total` and
   * `totalApproved` below instead. Counting only the named ones made
   * the panel read "0 of 1 approved" on a page whose one reviewer was
   * its owner and had approved it.
   */
  requested: number;
  approved: number;
  rejected: number;
  pending: number;
  stale: number;
  /** Whether anybody owns this page, and so whose approval is required. */
  ownerRequired: boolean;
  /** Whether the owner is named on the page or inherited from the bubble. */
  ownerSource: "page" | "bubble";
  ownerApproved: boolean;
  ownerNames: string[];
  /** Everybody whose approval the page needs, owner included. */
  total: number;
  totalApproved: number;
  /** How many of those approved an earlier version of the page. */
  totalStale: number;
  state: "unreviewed" | "approved" | "stale" | "rejected";
  reviewers: ReviewerRow[];
};

/**
 * Where the page stands against the content as it is right now.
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
  const rows = await reviewersFor(strapi, documentId);
  const { owners, source } = await ownersOfPage(strapi, documentId);

  const named = rows.filter((row) => row.reviewer_kind !== "owner");
  const ownerRows = rows.filter((row) => row.reviewer_kind === "owner");

  const counts = { approved: 0, rejected: 0, pending: 0, stale: 0 };
  const current = (row: ReviewerRow) =>
    Boolean(signature) && row.signature === signature;

  for (const row of named) {
    if (row.decision === "rejected") {
      counts.rejected += 1;
    } else if (row.decision === "approved") {
      // An approval given against different content is not an approval
      // of this one, but it is not a rejection either: it is somebody
      // who has to look again.
      if (current(row)) {
        counts.approved += 1;
      } else {
        counts.stale += 1;
      }
    } else {
      counts.pending += 1;
    }
  }

  // A bubble nobody owns has no owner to wait for. Enforcing it anyway
  // would make every page there unpublishable the moment the role is
  // created and before anybody has been given it.
  const ownerRequired = owners.length > 0;
  const ownerApproved = ownerRows.some(
    (row) => row.decision === "approved" && current(row)
  );
  const ownerRejected = ownerRows.some((row) => row.decision === "rejected");
  const ownerStale = ownerRows.some(
    (row) => row.decision === "approved" && !current(row)
  );

  const ownerOutstanding = ownerRequired && !ownerApproved;

  let state: PanelState["state"] = "unreviewed";

  if (counts.rejected > 0 || ownerRejected) {
    state = "rejected";
  } else if (counts.approved === named.length && !ownerOutstanding) {
    state = "approved";
  } else if (
    // Everything that has been answered was answered about older
    // content, and nothing is merely waiting its turn.
    (counts.stale > 0 || ownerStale) &&
    counts.pending === 0 &&
    (!ownerRequired || ownerStale)
  ) {
    state = "stale";
  }

  // What a person is shown. The owner counts as a reviewer here even
  // though the gate keeps them separate: somebody reading "2 of 3" is
  // asking how many of the people this page is waiting on have said
  // yes, and the owner is one of them.
  const ownerCounted = ownerRequired || ownerRows.length > 0;
  const ownerStaleNow = !ownerApproved && ownerStale;

  return {
    empty: named.length === 0 && !ownerRequired,
    requested: named.length,
    ...counts,
    ownerRequired,
    ownerSource: source,
    ownerApproved,
    ownerNames: owners.map(nameOf),
    total: named.length + (ownerCounted ? 1 : 0),
    totalApproved: counts.approved + (ownerApproved ? 1 : 0),
    totalStale: counts.stale + (ownerStaleNow ? 1 : 0),
    state,
    reviewers: rows.map((row) => ({ ...row, current: current(row) })),
  };
};

/**
 * The rows this person answers for, and whether they own the bubble.
 *
 * A person answers for themselves, for any requested role they hold,
 * and for the owners if they are one.
 */
export const answerableBy = async (
  strapi: Core.Strapi,
  documentId: string,
  user: { id?: number; roles?: { code?: string }[] } | undefined
) => {
  if (!user?.id) {
    return { rows: [] as ReviewerRow[], isOwner: false };
  }

  const rows = await reviewersFor(strapi, documentId);
  const codes = new Set(roleCodesOf(user));
  const { owners, source } = await ownersOfPage(strapi, documentId);

  // Named on the page, or holding the bubble's owner role when the page
  // names nobody. Not both: a page with its own owner is not also
  // answerable by whoever happens to hold the role.
  const isOwner =
    source === "page"
      ? owners.some((owner: any) => owner.id === user.id)
      : codes.has(ownerRoleCodeFor((await bubbleOf(strapi, documentId)) ?? ""));

  const mine = rows.filter(
    (row) =>
      (row.reviewer_kind === "user" && row.reviewer_id === user.id) ||
      (row.reviewer_kind === "role" &&
        Boolean(row.role_code) &&
        codes.has(row.role_code as string)) ||
      (row.reviewer_kind === "owner" && isOwner)
  );

  return { rows: mine, isOwner };
};

/** Whether this person has any standing to act on this page's review. */
export const mayAnswer = async (
  strapi: Core.Strapi,
  documentId: string,
  user: { id?: number; roles?: { code?: string }[] } | undefined
): Promise<boolean> => {
  const { rows, isOwner } = await answerableBy(strapi, documentId, user);

  return isOwner || rows.length > 0;
};

/**
 * Name the panel.
 *
 * Replaces whatever was there. Anything still on it keeps the decision
 * already made — re-sending the list with one person added should not
 * wipe three approvals — and anything dropped is forgotten along with
 * it. Owner rows are never touched: they are not part of the named
 * panel, and nobody chooses them.
 */
export const requestReviews = async (
  strapi: Core.Strapi,
  documentId: string,
  wanted: { userIds?: number[]; roleIds?: number[] },
  requestedBy: { id?: number; name?: string } | undefined
): Promise<ReviewerRow[]> => {
  const userIds = [...new Set((wanted.userIds ?? []).filter(Number.isFinite))];
  const roleIds = [...new Set((wanted.roleIds ?? []).filter(Number.isFinite))];

  if (userIds.length === 0 && roleIds.length === 0) {
    throw new Error("Ask at least one person or role to review it.");
  }

  const users = await strapi.db.query("admin::user").findMany({
    where: { id: { $in: userIds.length ? userIds : [-1] } },
    select: ["id", "firstname", "lastname", "email"],
  });

  const roles = await strapi.db.query("admin::role").findMany({
    where: { id: { $in: roleIds.length ? roleIds : [-1] } },
    select: ["id", "code", "name"],
  });

  const missing = [
    ...userIds.filter((id) => !users.some((user: any) => user.id === id)),
    ...roleIds.filter((id) => !roles.some((role: any) => role.id === id)),
  ];

  if (missing.length) {
    throw new Error(`No such user or role: ${missing.join(", ")}`);
  }

  const existing = await reviewersFor(strapi, documentId);
  const keepUser = new Set(userIds);
  const keepRole = new Set(roleIds);

  for (const row of existing) {
    if (row.reviewer_kind === "owner") {
      continue;
    }

    const kept =
      row.reviewer_kind === "user"
        ? keepUser.has(row.reviewer_id as number)
        : keepRole.has(row.role_id as number);

    if (!kept) {
      await strapi.db.query(REVIEWER_UID).delete({ where: { id: row.id } });
    }
  }

  const has = (kind: ReviewerKind, id: number) =>
    existing.some(
      (row) =>
        row.reviewer_kind === kind &&
        (kind === "user" ? row.reviewer_id : row.role_id) === id
    );

  const by = {
    requested_by: requestedBy?.id ?? null,
    requested_by_name: requestedBy?.name ?? "",
    requested_at: new Date(),
    decision: "pending" as const,
    publishedAt: new Date(),
  };

  for (const user of users) {
    if (has("user", user.id)) {
      continue;
    }

    await strapi.db.query(REVIEWER_UID).create({
      data: {
        page_document_id: documentId,
        reviewer_kind: "user",
        reviewer_id: user.id,
        reviewer_name: nameOf(user),
        reviewer_email: user.email ?? "",
        ...by,
      },
    });
  }

  for (const role of roles) {
    if (has("role", role.id)) {
      continue;
    }

    await strapi.db.query(REVIEWER_UID).create({
      data: {
        page_document_id: documentId,
        reviewer_kind: "role",
        role_id: role.id,
        role_code: role.code,
        role_name: role.name,
        ...by,
      },
    });
  }

  return reviewersFor(strapi, documentId);
};

/**
 * Record a decision against everything this person answers for.
 *
 * One click can settle several rows: somebody who was named, holds a
 * requested role and owns the bubble has answered for all three, and
 * making them click once per row would be bookkeeping dressed up as
 * review.
 */
export const recordDecision = async (
  strapi: Core.Strapi,
  documentId: string,
  user: { id?: number; roles?: { code?: string }[] } | undefined,
  decision: "approved" | "rejected",
  signature: string | null,
  who: string,
  note?: string
): Promise<number> => {
  const { rows, isOwner } = await answerableBy(strapi, documentId, user);

  const settled = {
    decision,
    decided_by: user?.id ?? null,
    decided_by_name: who,
    decided_at: new Date(),
    signature: signature ?? null,
    note: note ? String(note).slice(0, 2000) : null,
  };

  let touched = 0;

  for (const row of rows) {
    await strapi.db.query(REVIEWER_UID).update({
      where: { id: row.id },
      data: settled,
    });

    touched += 1;
  }

  // An owner's approval is not something anybody requested, so the row
  // recording it is made the first time one of them decides.
  if (isOwner && !rows.some((row) => row.reviewer_kind === "owner")) {
    await strapi.db.query(REVIEWER_UID).create({
      data: {
        page_document_id: documentId,
        reviewer_kind: "owner",
        reviewer_id: user?.id ?? null,
        reviewer_name: who,
        ...settled,
        publishedAt: new Date(),
      },
    });

    touched += 1;
  }

  return touched;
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

/**
 * Roles that can be asked, with how many people hold each.
 *
 * The count is the thing worth showing: asking a role nobody holds
 * would wait forever, and the picker can say so before it is chosen.
 */
export const findRoles = async (
  strapi: Core.Strapi,
  query: string,
  limit = 10
) => {
  const term = String(query ?? "").trim();
  const where: Record<string, unknown> = {};

  if (term) {
    where.$or = [
      { name: { $containsi: term } },
      { code: { $containsi: term } },
    ];
  }

  const roles = await strapi.db.query("admin::role").findMany({
    where,
    select: ["id", "code", "name"],
    orderBy: { name: "asc" },
    limit,
  });

  const counted = [];

  for (const role of roles) {
    counted.push({
      id: role.id,
      code: role.code,
      name: role.name,
      holders: await strapi.db.query("admin::user").count({
        where: { roles: { id: role.id }, isActive: true },
      }),
    });
  }

  return counted;
};

/**
 * Make sure the page's owner has been asked, and is still being asked.
 *
 * Called whenever a page is written. An owner's job is to see changes,
 * so the asking should not be somebody's chore: an edit is itself the
 * request. Without this an owner row only appeared once an owner
 * happened to approve, which meant the thing the gate waits for was
 * invisible until after it had been satisfied.
 *
 * Idempotent against the content it is asked about. A pending request
 * is left alone, and a decision made about *this* content stands — so
 * saving a page twice does not wipe an approval that still describes
 * it. A decision about older content is reopened, because that is
 * exactly what has just stopped being true.
 */
export const ensureOwnerRequest = async (
  strapi: Core.Strapi,
  documentId: string,
  signature: string | null,
  requestedBy: { id?: number; name?: string } | undefined
): Promise<"asked" | "reopened" | "unchanged" | "no-owner"> => {
  const { owners, source } = await ownersOfPage(strapi, documentId);

  if (owners.length === 0) {
    return "no-owner";
  }

  const rows = await reviewersFor(strapi, documentId);
  const existing = rows.find((row) => row.reviewer_kind === "owner");

  // Named on the page, or the bubble's owners between them. The row
  // stands for whoever is answerable, not for one of them in
  // particular, and any of them can satisfy it.
  const named =
    source === "page"
      ? nameOf(owners[0])
      : `${owners.length} owner${owners.length === 1 ? "" : "s"}`;

  const asked = {
    requested_by: requestedBy?.id ?? null,
    requested_by_name: requestedBy?.name ?? "",
    requested_at: new Date(),
    decision: "pending" as const,
    decided_by: null,
    decided_by_name: null,
    decided_at: null,
    signature: null,
  };

  if (!existing) {
    await strapi.db.query(REVIEWER_UID).create({
      data: {
        page_document_id: documentId,
        reviewer_kind: "owner",
        reviewer_id: source === "page" ? owners[0].id : null,
        reviewer_name: named,
        reviewer_email: source === "page" ? owners[0].email ?? "" : "",
        ...asked,
        publishedAt: new Date(),
      },
    });

    return "asked";
  }

  // Still waiting, or already decided on the page as it stands now.
  if (
    existing.decision === "pending" ||
    (Boolean(signature) && existing.signature === signature)
  ) {
    return "unchanged";
  }

  await strapi.db.query(REVIEWER_UID).update({
    where: { id: existing.id },
    data: {
      ...asked,
      reviewer_id: source === "page" ? owners[0].id : null,
      reviewer_name: named,
      reviewer_email: source === "page" ? owners[0].email ?? "" : "",
    },
  });

  return "reopened";
};

/**
 * Give a kind to the rows written before there were kinds.
 *
 * The panel started as a list of named people, so those rows carry no
 * `reviewer_kind`. The gate now reads that field to tell a person from
 * a role from an owner, and a null reads as none of them: the row is
 * counted as something to wait for that nobody can ever satisfy, which
 * would leave the page unpublishable with no way to see why.
 *
 * Every one of them was a named person, so that is what they become.
 */
export const settleReviewerKinds = async (strapi: Core.Strapi) => {
  const rows = (await strapi.db.query(REVIEWER_UID).findMany({
    where: { reviewer_kind: { $null: true } },
    select: ["id"],
  })) as { id: number }[];

  if (rows.length === 0) {
    return;
  }

  const meta = strapi.db.metadata.get(REVIEWER_UID) as {
    tableName: string;
    attributes: Record<string, { columnName?: string }>;
  };

  const column = meta.attributes.reviewer_kind?.columnName ?? "reviewer_kind";

  for (const row of rows) {
    await strapi.db
      .connection(meta.tableName)
      .where({ id: row.id })
      .update({ [column]: "user" });
  }

  strapi.log.info(
    `Recorded ${rows.length} reviewer row(s) as named people`
  );
};
