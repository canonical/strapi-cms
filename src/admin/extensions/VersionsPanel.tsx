import * as React from "react";
import { useTheme } from "styled-components";
import { useFetchClient, useQueryParams } from "@strapi/strapi/admin";
import {
  buildValidParams,
  unstable_useDocument,
} from "@strapi/content-manager/strapi-admin";
import type { PanelComponent } from "@strapi/content-manager/strapi-admin";

import { DOCUMENT_SAVED_EVENT } from "./documentEvents";
import { useReviewOpen } from "./reviewState";
import { requestPreviewRefresh } from "./previewEvents";

/**
 * Version history for a page, navigated like undo/redo.
 *
 * Strapi's own Content History is an Enterprise feature and is off on this
 * install, so this reads the snapshots recorded by the version middleware
 * (src/versions). The arrows step through history and apply each snapshot
 * as they go; stepping does not append new entries, so moving back and
 * forth leaves the history exactly as it was.
 *
 * Which version the page is on comes from the server, not from an
 * assumption that it is the newest one: stepping back records nothing,
 * so a page opened later can be sitting anywhere in its history.
 *
 * Applying a snapshot changes the page on the server, which leaves the
 * edit form holding the version it was showing before. The form is the
 * preview's source, so until it catches up the preview would render the
 * old content. Refetching the document puts both back in step, and
 * Strapi's form resets itself whenever its initial values change.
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
  collectionType: string;
  documentId?: string;
  model: string;
};

const VersionsPanelContent = ({
  collectionType,
  documentId,
  model,
}: ContentProps) => {
  const theme = useTheme() as unknown as { colors?: Record<string, string> };
  const { get, post } = useFetchClient();
  const [{ query }] = useQueryParams();

  // The same arguments the edit view uses, so this subscribes to the
  // document already in the cache rather than a second copy of it —
  // refetching here is what brings the form up to date.
  const params = React.useMemo(() => buildValidParams(query), [query]);
  const { refetch } = unstable_useDocument(
    { collectionType, model, documentId, params },
    { skip: !documentId }
  ) as unknown as { refetch?: () => Promise<unknown> };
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
    if (!versions || !documentId) {
      return;
    }

    // From a page that matches no saved version, back goes to the newest
    // one rather than skipping over it.
    const next = onAVersion ? index + delta : 0;

    if (next < 0 || next >= versions.length) {
      return;
    }

    setBusy(true);

    // Spinner up now. The preview then waits for the restored version to
    // reach the form rather than for a fixed delay, so it is showing the
    // new content by the time the spinner stops.
    requestPreviewRefresh("arm");

    try {
      // record=false: navigating history must not rewrite it.
      await post(
        `/page-versions/${versions[next].documentId}/restore?record=false`
      );

      setIndex(next);
      setOnAVersion(true);

      if (refetch) {
        // Pulls the applied version into the form, so the preview has
        // the right content to render when its spinner is up.
        await refetch();

        // The server is done. The preview waits for the restored values
        // to reach the form before fetching the page, and gives up
        // waiting shortly after this when they never will — which is
        // what happens when the restored version matches the one
        // already on screen.
        requestPreviewRefresh("settle");
      } else {
        // Only if the content manager's document hook has moved: a
        // reload is heavy-handed but still shows the right page.
        window.location.reload();
        return;
      }

      setBusy(false);
    } catch {
      setError("Could not apply that version.");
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
        <p style={{ fontSize: "1.1rem", margin: 0, opacity: 0.8 }}>
          Applying…
        </p>
      ) : null}
    </div>
  );
};

/** The collections that keep a version history. Mirrors `src/versions`. */
const VERSIONED = ["api::page.page", "api::engage-page.engage-page"];

export const VersionsPanel: PanelComponent = ({
  collectionType,
  documentId,
  model,
}) => {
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
        collectionType={collectionType}
        documentId={documentId}
        model={model}
      />
    ),
  };
};

export default VersionsPanel;
