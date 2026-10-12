/**
 * Content version history.
 *
 * Strapi's own Content History is an Enterprise feature and is disabled on
 * this Community install, so page snapshots are recorded here instead.
 *
 * Every write to a page — create, update, publish, unpublish, restore —
 * appends a snapshot of the whole document. Nothing is ever overwritten,
 * so history is append-only and a restore is just another entry.
 */
import type { Core } from "@strapi/strapi";

import { createHash } from "crypto";

import { deepPopulate } from "../utils/populate";

const PAGE_UID = "api::page.page" as const;
const ENGAGE_UID = "api::engage-page.engage-page" as const;
const VERSION_UID = "api::page-version.page-version" as const;

/**
 * The collections that keep a history, and what each one calls the two
 * fields the panel lists them by.
 *
 * Engage pages are versioned the same way ordinary pages are — the
 * machinery never cared what it was snapshotting, only what to label the
 * entry with. They differ just in naming: a page has a `route` and a
 * `title`, an engage page a `path` and a `topic_name`.
 */
type Versioned = { route: string; title: string };

export const VERSIONED: Record<string, Versioned> = {
  [PAGE_UID]: { route: "route", title: "title" },
  [ENGAGE_UID]: { route: "path", title: "topic_name" },
};

export const isVersioned = (uid: string): boolean => uid in VERSIONED;

/** Older rows predate the column and were all pages. */
const uidOf = (version: { content_type?: string } | null): string =>
  version?.content_type && isVersioned(version.content_type)
    ? version.content_type
    : PAGE_UID;

/** Writes that are worth a snapshot. */
const TRACKED_ACTIONS = new Set([
  "create",
  "update",
  "publish",
  "unpublish",
]);

/**
 * How many snapshots to keep per page. Old ones are pruned on write so a
 * frequently edited page cannot grow the table without bound.
 */
const RETAINED_VERSIONS = 50;

type SnapshotAction = "create" | "update" | "publish" | "unpublish" | "restore";

/**
 * Set while a snapshot is being applied for navigation rather than for a
 * restore. Stepping back and forth through history would otherwise append
 * an entry per click, and the list you are navigating would grow as you
 * move through it.
 *
 * Single-threaded and only ever set around one awaited update, so no
 * lock is needed; two editors navigating the same page at the same
 * instant could still miss a snapshot, which is a fair trade here.
 */
let applyingSnapshot = false;

/**
 * Component ids belong to the rows a snapshot was taken from. Replaying
 * them on restore would make Strapi try to adopt rows that have since
 * changed or gone, so the tree is rebuilt from values alone.
 */
const stripIdentifiers = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(stripIdentifiers);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key !== "id" && key !== "documentId")
        .map(([key, entry]) => [key, stripIdentifiers(entry)])
    );
  }

  return value;
};

/**
 * Fields about how a page is being handled rather than what it says:
 * where it stands in review, when it is due to publish, who owns it,
 * and the bubble its route puts it in.
 *
 * None of them belongs in a version. A version answers "what did this
 * page say on Tuesday", and stepping through history to look at
 * Tuesday must not also hand the page Tuesday's approval. It did: the
 * history panel shows an older version by applying it to the draft,
 * so browsing history wrote that version's `review_status` and
 * `reviewed_signature` over the live ones and undid a sign-off given
 * minutes earlier.
 *
 * `contentSignature` is built from the same list, so a decision about
 * a page, a scheduled publish, or handing it to somebody else does not
 * read as an edit to it and cost the page its approval.
 */
export const HANDLING_FIELDS = [
  "review_status",
  "reviewed_by",
  "reviewed_at",
  "reviewed_signature",
  "publish_at",
  "owner",
  // Denormalised from `route`, and recomputed from it on every write,
  // so a snapshot of it is a stale copy of something already stored.
  "bubble_slug",
] as const;

/** Fields that describe the row rather than the content. */
const SNAPSHOT_EXCLUDED = new Set<string>([
  "createdAt",
  "updatedAt",
  "publishedAt",
  "createdBy",
  "updatedBy",
  "localizations",
  ...HANDLING_FIELDS,
]);

/**
 * The content of a page, without the bookkeeping columns.
 *
 * Typed loosely on purpose: it is stored in a `json` field, whose type
 * does not describe an object of arbitrary shape.
 */
const contentOnly = (document: Record<string, unknown>): any =>
  Object.fromEntries(
    Object.entries(document).filter(([key]) => !SNAPSHOT_EXCLUDED.has(key))
  );

/**
 * A stable string for two content trees, so they can be compared. Key
 * order is not meaningful in JSON and the database does not preserve it,
 * so it is sorted away before comparing.
 */
const canonical = (value: unknown): string => {
  const normalise = (entry: unknown): unknown => {
    if (Array.isArray(entry)) {
      return entry.map(normalise);
    }

    if (entry && typeof entry === "object") {
      return Object.fromEntries(
        Object.entries(entry as Record<string, unknown>)
          .filter(([, item]) => item !== undefined)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, item]) => [key, normalise(item)])
      );
    }

    return entry;
  };

  return JSON.stringify(normalise(value));
};

/**
 * Which of these versions the page is sitting on, or null if it matches
 * none of them.
 *
 * The panel cannot assume it is on the newest one. Stepping back through
 * history leaves the page on an older version without recording
 * anything, so a page opened later can be sitting anywhere. Guessing
 * "newest" made the first arrow press look like it did nothing, because
 * it restored the version already on screen.
 */
export const currentVersionIndex = async (
  strapi: Core.Strapi,
  pageDocumentId: string,
  snapshots: unknown[],
  uid: string = PAGE_UID
) => {
  const document = await strapi.documents(uid as any).findOne({
    documentId: pageDocumentId,
    status: "draft",
    populate: deepPopulate(strapi, uid) as any,
  } as any);

  if (!document) {
    return null;
  }

  const now = canonical(
    stripIdentifiers(contentOnly(document as Record<string, unknown>))
  );

  const index = snapshots.findIndex(
    (snapshot) =>
      canonical(
        stripIdentifiers(contentOnly(snapshot as Record<string, unknown>))
      ) === now
  );

  return index === -1 ? null : index;
};

/**
 * A page's content, as the comparison sees it: the stored document with
 * the bookkeeping columns and the row ids taken off.
 */
export const comparableContent = async (
  strapi: Core.Strapi,
  documentId: string,
  status: "draft" | "published"
): Promise<Record<string, unknown> | null> => {
  const document = (await strapi.documents(PAGE_UID).findOne({
    documentId,
    status,
    populate: deepPopulate(strapi, PAGE_UID) as any,
  } as any)) as Record<string, unknown> | null;

  return document
    ? (stripIdentifiers(contentOnly(document)) as Record<string, unknown>)
    : null;
};

/** Whether two content trees say the same thing. */
export const sameContent = (left: unknown, right: unknown) =>
  canonical(left) === canonical(right);

/**
 * A short, stable fingerprint of a page's current draft content.
 *
 * Built from the same canonical form the version history compares
 * against, so two pages fingerprint alike exactly when the history
 * would call them the same content.
 *
 * `alsoExcluded` drops fields that describe how a page is being handled
 * rather than what it says — its review status, its scheduled publish
 * time — so a decision about the page, or the scheduler acting on it,
 * is not mistaken for an edit to it.
 */
export const contentSignature = async (
  strapi: Core.Strapi,
  documentId: string,
  alsoExcluded: Iterable<string> = []
): Promise<string | null> => {
  const document = (await strapi.documents(PAGE_UID).findOne({
    documentId,
    status: "draft",
    populate: deepPopulate(strapi, PAGE_UID) as any,
  } as any)) as Record<string, unknown> | null;

  if (!document) {
    return null;
  }

  const drop = new Set(alsoExcluded);

  const content = Object.fromEntries(
    Object.entries(contentOnly(document)).filter(([key]) => !drop.has(key))
  );

  return createHash("sha256")
    .update(canonical(stripIdentifiers(content)))
    .digest("hex");
};

/**
 * Set while something that is not a person is writing, so the history
 * can say what did it. The scheduler uses this; there is no request
 * context behind a cron job, so the author would otherwise be blank.
 */
let attributedTo: string | null = null;

export const recordingAs = async <T>(author: string, work: () => Promise<T>) => {
  attributedTo = author;

  try {
    return await work();
  } finally {
    attributedTo = null;
  }
};

const currentAuthor = (strapi: Core.Strapi) => {
  if (attributedTo) {
    return attributedTo;
  }

  const user = strapi.requestContext?.get()?.state?.user as
    | { firstname?: string; lastname?: string; email?: string }
    | undefined;

  if (!user) {
    return "";
  }

  const name = [user.firstname, user.lastname].filter(Boolean).join(" ");

  return name || user.email || "";
};

const prune = async (strapi: Core.Strapi, pageDocumentId: string) => {
  // Keyed on the documentId alone: it is unique across collections, so
  // one page's history can never prune another's.
  const versions = await strapi.documents(VERSION_UID).findMany({
    filters: { page_document_id: pageDocumentId },
    fields: ["id"],
    sort: "createdAt:desc",
    limit: -1,
  });

  for (const stale of versions.slice(RETAINED_VERSIONS)) {
    await strapi
      .documents(VERSION_UID)
      .delete({ documentId: (stale as { documentId: string }).documentId });
  }
};

/**
 * Record the state of a page after a change.
 *
 * The document is re-read with a deep populate rather than snapshotting
 * whatever the caller passed: a partial update only carries the fields
 * that changed, and a snapshot has to hold the whole page to be able to
 * restore it.
 */
export const recordVersion = async (
  strapi: Core.Strapi,
  documentId: string,
  action: SnapshotAction,
  uid: string = PAGE_UID
) => {
  const fields = VERSIONED[uid];

  if (!fields) {
    return;
  }

  const document = (await strapi.documents(uid as any).findOne({
    documentId,
    populate: deepPopulate(strapi, uid) as any,
    status: "draft",
  })) as Record<string, unknown> | null;

  if (!document) {
    return;
  }

  await strapi.documents(VERSION_UID).create({
    data: {
      page_document_id: documentId,
      content_type: uid,
      // Stored under the page's names whatever the collection calls
      // them, so the panel lists both kinds the same way.
      route: (document[fields.route] as string) ?? "",
      title: (document[fields.title] as string) ?? "",
      action,
      author: currentAuthor(strapi),
      snapshot: contentOnly(document),
    },
  } as any);

  await prune(strapi, documentId);
};

/**
 * A snapshot, ready to be put back: without the ids of the rows it was
 * taken from, and without the fields that describe how a page is being
 * handled rather than what it says.
 */
export const restorableContent = (snapshot: Record<string, unknown>) =>
  stripIdentifiers(contentOnly(snapshot)) as Record<string, unknown>;

/**
 * One version's content, without applying it.
 *
 * What the history panel reads to put an older version into the edit
 * form. The form is where a revert belongs: there it is an unsaved
 * change the editor can look at, keep or abandon, and saving it appends
 * a new version the way any other edit does. Writing the page here
 * instead — which is what stepping through history used to do, just to
 * show you an old version — left nothing to save, nothing in the
 * history to show it had happened, and no way back except stepping
 * again.
 */
export const versionContent = async (
  strapi: Core.Strapi,
  versionDocumentId: string
) => {
  const version = (await strapi.documents(VERSION_UID).findOne({
    documentId: versionDocumentId,
  })) as { snapshot?: Record<string, unknown> } | null;

  return version?.snapshot ? restorableContent(version.snapshot) : null;
};

/**
 * Replace a page's current draft with the content of a snapshot.
 *
 * The restore is an ordinary update, so it goes through the same route
 * validation as any other edit and appends its own version entry.
 */
export const restoreVersion = async (
  strapi: Core.Strapi,
  versionDocumentId: string,
  { record = true }: { record?: boolean } = {}
) => {
  const version = (await strapi.documents(VERSION_UID).findOne({
    documentId: versionDocumentId,
  })) as {
    page_document_id?: string;
    content_type?: string;
    snapshot?: Record<string, unknown>;
  } | null;

  if (!version?.page_document_id || !version.snapshot) {
    return null;
  }

  const data = restorableContent(version.snapshot);

  applyingSnapshot = !record;

  let restored;

  try {
    restored = await strapi.documents(uidOf(version) as any).update({
      documentId: version.page_document_id,
      data: data as any,
    });
  } finally {
    applyingSnapshot = false;
  }

  if (record) {
    await recordVersion(
      strapi,
      version.page_document_id,
      "restore",
      uidOf(version)
    );
  }

  return restored;
};

/**
 * Take a page's history with it when it is deleted.
 *
 * A snapshot points at its page by documentId rather than by a
 * relation, because a page has one row per status and a relation would
 * have to pick one of them. Nothing cascades from a plain column, so
 * the clearing up is done here — otherwise the table keeps the history
 * of every page ever deleted.
 */
export const deleteVersionsFor = async (
  strapi: Core.Strapi,
  documentId: string | undefined,
  uid: string = PAGE_UID
) => {
  if (!documentId) {
    return;
  }

  // Another row with the same documentId means the other status is
  // still there, and the page as a whole has not gone.
  const remaining = await strapi.db.query(uid as any).count({
    where: { documentId },
  });

  if (remaining > 0) {
    return;
  }

  const gone = await strapi.db.query(VERSION_UID).deleteMany({
    where: { page_document_id: documentId },
  });

  if (gone?.count) {
    strapi.log.info(`Removed ${gone.count} versions with ${documentId}`);
  }
};

/**
 * Snapshot every tracked write to a page.
 *
 * Runs after the write so the snapshot reflects what was actually stored,
 * and never lets a failure here fail the save itself — losing a history
 * entry is an annoyance, losing the edit is not.
 */
export const registerVersionMiddleware = (strapi: Core.Strapi) => {
  strapi.documents.use(async (context, next) => {
    const result = await next();

    if (
      applyingSnapshot ||
      !isVersioned(context.uid) ||
      !TRACKED_ACTIONS.has(context.action)
    ) {
      return result;
    }

    const documentId =
      (result as { documentId?: string })?.documentId ??
      (context.params as { documentId?: string })?.documentId;

    if (!documentId) {
      return result;
    }

    try {
      await recordVersion(
        strapi,
        documentId,
        context.action as SnapshotAction,
        context.uid
      );
    } catch (error) {
      strapi.log.error(
        `Could not record a version for ${documentId}: ${
          (error as Error).message
        }`
      );
    }

    return result;
  });
};
