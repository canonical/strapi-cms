import * as React from "react";
import { useTheme } from "styled-components";
import { useFetchClient } from "@strapi/strapi/admin";
import { unstable_useContentManagerContext as useContentManagerContext } from "@strapi/strapi/admin";
import type { PanelComponent } from "@strapi/content-manager/strapi-admin";

import { DOCUMENT_SAVED_EVENT } from "./documentEvents";
import { useReviewOpen } from "./reviewState";
import {
  forDocument,
  type Attribute,
  type ComponentSchema,
  type Row,
} from "./formValues";

/**
 * Version history for a page, navigated like undo/redo.
 *
 * Strapi's own Content History is an Enterprise feature and is off on
 * this install, so this reads the snapshots recorded by the version
 * middleware (src/versions). The arrows step through history and put
 * each version into the edit form.
 *
 * Into the form, not onto the page. Stepping used to write the draft on
 * the server — the only way to see an old version was to become it —
 * and three things followed from that. Save had nothing left to do, so
 * the button sat disabled and there was no way to confirm a revert.
 * Nothing was appended to the history, so the revert left no trace.
 * And the snapshot carried the page's review state with it, so looking
 * at last week's version quietly undid this morning's approval.
 *
 * Now a revert is an unsaved change like any other: look at it, keep it
 * or navigate away from it, and Save commits it as a new version on top
 * of the history rather than rewriting what is already there. The
 * preview follows the form, so it updates as you step without anything
 * being written.
 */

type Version = {
  documentId: string;
  action: string;
  author?: string;
  title?: string;
  createdAt: string;
};

const ACTION_LABELS: Record<string, string> = {
  create: "Created",
  update: "Saved",
  publish: "Published",
  unpublish: "Unpublished",
  restore: "Restored",
};

const formatWhen = (iso: string) => {
  const when = new Date(iso);
  const minutesAgo = Math.round((Date.now() - when.getTime()) / 60000);

  if (minutesAgo < 1) return "just now";
  if (minutesAgo < 60) return `${minutesAgo} min ago`;
  if (minutesAgo < 60 * 24) return `${Math.round(minutesAgo / 60)} h ago`;

  return when.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const arrowStyle = (
  disabled: boolean,
  accent: string
): React.CSSProperties => ({
  background: "transparent",
  border: `1px solid ${disabled ? "currentColor" : accent}`,
  borderRadius: "2px",
  color: disabled ? "inherit" : accent,
  cursor: disabled ? "not-allowed" : "pointer",
  fontSize: "1.4rem",
  lineHeight: 1,
  opacity: disabled ? 0.4 : 1,
  padding: "0.3rem 1rem",
});

type ContentProps = {
  documentId?: string;
};

const VersionsPanelContent = ({
  documentId,
}: ContentProps) => {
  const theme = useTheme() as unknown as { colors?: Record<string, string> };
  const { get } = useFetchClient();

  // The form the edit view is already holding. Read from the content
  // manager's context rather than a second `useForm`, which took down
  // the whole panel column when it was tried.
  const context = useContentManagerContext() as unknown as {
    components?: Record<string, ComponentSchema>;
    contentType?: { attributes?: Record<string, Attribute> };
    form?: {
      values?: Row;
      modified?: boolean;
      setValues?: (values: Row) => void;
    };
  };

  const form = context?.form;
  const [versions, setVersions] = React.useState<Version[] | null>(null);
  const [index, setIndex] = React.useState(0);
  // null when the page matches no saved version: it has been edited and
  // saved since, or restored from something that has been pruned.
  const [onAVersion, setOnAVersion] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const accent = theme?.colors?.primary600 ?? "#e95420";

  const load = React.useCallback(async () => {
    if (!documentId) {
      return;
    }

    try {
      const response = await get(`/page-versions/${documentId}`);
      // The endpoint answers { data: Version[], meta: { current } }; the
      // client types the body as unknown.
      const body = response?.data as
        | { data?: Version[]; meta?: { current?: number | null } }
        | undefined;
      const current = body?.meta?.current ?? null;

      setVersions(body?.data ?? []);
      setIndex(current ?? 0);
      setOnAVersion(current !== null);
      setError(null);
    } catch {
      setError("Could not load the history.");
    }
  }, [get, documentId]);

  React.useEffect(() => {
    load();
  }, [load]);

  // A save records a version, and that version is the newest one, so the
  // list and the position are both stale the moment the write lands.
  // Nothing else tells this panel a save happened — Strapi has no hook
  // for it — so it listens for the write being observed on the network.
  React.useEffect(() => {
    const handler = () => load();

    window.addEventListener(DOCUMENT_SAVED_EVENT, handler);

    return () => window.removeEventListener(DOCUMENT_SAVED_EVENT, handler);
  }, [load]);

  const step = async (delta: number) => {
    if (!versions || !documentId || !form?.setValues) {
      return;
    }

    // From a page that matches no saved version, back goes to the newest
    // one rather than skipping over it.
    const next = onAVersion ? index + delta : 0;

    if (next < 0 || next >= versions.length) {
      return;
    }

    setBusy(true);

    try {
      const response = await get(
        `/page-versions/${versions[next].documentId}/content`
      );
      const content = (response?.data as { data?: Row })?.data;

      if (!content) {
        throw new Error();
      }

      // Into the form as an unsaved change. The preview renders from
      // the form, so it follows along without anything being written,
      // and Save is now the thing that commits the revert.
      form.setValues(
        forDocument(
          context?.components ?? {},
          context?.contentType?.attributes ?? {},
          content
        )
      );

      setIndex(next);
      setOnAVersion(true);
      setBusy(false);
    } catch {
      setError("Could not load that version.");
      setBusy(false);
    }
  };

  if (!documentId) {
    return (
      <p style={{ fontSize: "1.2rem" }}>Save the page to start its history.</p>
    );
  }

  if (error) {
    return <p style={{ fontSize: "1.2rem" }}>{error}</p>;
  }

  if (!versions) {
    return <p style={{ fontSize: "1.2rem" }}>Loading…</p>;
  }

  if (versions.length === 0) {
    return (
      <p style={{ fontSize: "1.2rem" }}>
        No history yet. The next save records the first version.
      </p>
    );
  }

  const current = versions[Math.min(index, versions.length - 1)];
  // Off the history entirely: the only way back on is the newest entry.
  const atNewest = onAVersion ? index <= 0 : true;
  const atOldest = onAVersion ? index >= versions.length - 1 : false;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem" }}>
      <div
        style={{
          alignItems: "center",
          display: "flex",
          gap: "0.8rem",
          justifyContent: "space-between",
        }}
      >
        <button
          type="button"
          onClick={() => step(1)}
          disabled={busy || atOldest}
          aria-label="Older version"
          title="Older version"
          style={arrowStyle(busy || atOldest, accent)}
        >
          ←
        </button>

        <span style={{ fontSize: "1.2rem", textAlign: "center" }}>
          {onAVersion ? versions.length - index : "—"} of {versions.length}
        </span>

        <button
          type="button"
          onClick={() => step(-1)}
          disabled={busy || atNewest}
          aria-label="Newer version"
          title="Newer version"
          style={arrowStyle(busy || atNewest, accent)}
        >
          →
        </button>
      </div>

      <p style={{ fontSize: "1.2rem", margin: 0 }}>
        {onAVersion ? (
          <>
            {ACTION_LABELS[current.action] ?? current.action}
            {" · "}
            {formatWhen(current.createdAt)}
          </>
        ) : (
          "Not on a saved version"
        )}
        {onAVersion && current.author ? (
          <span style={{ display: "block", opacity: 0.7 }}>
            {current.author}
          </span>
        ) : null}
        {onAVersion && atNewest ? (
          <span style={{ display: "block", opacity: 0.7 }}>
            Latest version
          </span>
        ) : null}
      </p>

      {busy ? (
        <p style={{ fontSize: "1.1rem", margin: 0, opacity: 0.8 }}>Loading…</p>
      ) : null}

      {!busy && form?.modified ? (
        <p style={{ fontSize: "1.1rem", margin: 0, opacity: 0.8 }}>
          Unsaved. Save to keep this version — it is added to the top of
          the history, and nothing already there changes.
        </p>
      ) : null}
    </div>
  );
};

/** The collections that keep a version history. Mirrors `src/versions`. */
const VERSIONED = ["api::page.page", "api::engage-page.engage-page"];

export const VersionsPanel: PanelComponent = ({ documentId, model }) => {
  // The decision card takes this slot while Pending approval is the tab
  // on show: a reviewer is deciding on the draft in front of them, not
  // stepping back through what it used to be.
  const reviewIsOpen = useReviewOpen();

  // Both collections keep a history, and the card is the same for both
  // — it lists what changed and when, which does not depend on what was
  // being changed.
  if (!VERSIONED.includes(model) || reviewIsOpen) {
    return null;
  }

  return {
    title: "Version history",
    content: (
      <VersionsPanelContent
        documentId={documentId}
      />
    ),
  };
};

export default VersionsPanel;
