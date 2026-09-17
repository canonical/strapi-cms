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

import { deepPopulate } from "../utils/populate";

const PAGE_UID = "api::page.page" as const;
const VERSION_UID = "api::page-version.page-version" as const;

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

/** Fields that describe the row rather than the content. */
const SNAPSHOT_EXCLUDED = new Set([
  "createdAt",
  "updatedAt",
  "publishedAt",
  "createdBy",
  "updatedBy",
  "localizations",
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
  snapshots: unknown[]
) => {
  const document = await strapi.documents(PAGE_UID).findOne({
    documentId: pageDocumentId,
    status: "draft",
    populate: deepPopulate(strapi, PAGE_UID) as any,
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

const currentAuthor = (strapi: Core.Strapi) => {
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
  action: SnapshotAction
) => {
  const document = (await strapi.documents(PAGE_UID).findOne({
    documentId,
    populate: deepPopulate(strapi, PAGE_UID) as any,
    status: "draft",
  })) as Record<string, unknown> | null;

  if (!document) {
    return;
  }

  await strapi.documents(VERSION_UID).create({
    data: {
      page_document_id: documentId,
      route: (document.route as string) ?? "",
      title: (document.title as string) ?? "",
      action,
      author: currentAuthor(strapi),
      snapshot: contentOnly(document),
    },
  });

  await prune(strapi, documentId);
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
  })) as { page_document_id?: string; snapshot?: Record<string, unknown> } | null;

  if (!version?.page_document_id || !version.snapshot) {
    return null;
  }

  const data = stripIdentifiers(contentOnly(version.snapshot)) as Record<
    string,
    unknown
  >;

  applyingSnapshot = !record;

  let restored;

  try {
    restored = await strapi.documents(PAGE_UID).update({
      documentId: version.page_document_id,
      data: data as any,
    });
  } finally {
    applyingSnapshot = false;
  }

  if (record) {
    await recordVersion(strapi, version.page_document_id, "restore");
  }

  return restored;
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
      context.uid !== PAGE_UID ||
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
      await recordVersion(strapi, documentId, context.action as SnapshotAction);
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
