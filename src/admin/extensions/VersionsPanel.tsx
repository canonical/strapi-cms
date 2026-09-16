import * as React from "react";
import { useTheme } from "styled-components";
import { useFetchClient } from "@strapi/strapi/admin";
import type { PanelComponent } from "@strapi/content-manager/strapi-admin";

import { PREVIEW_REFRESH_EVENT } from "./previewEvents";

/**
 * Version history for a page, navigated like undo/redo.
 *
 * Strapi's own Content History is an Enterprise feature and is off on this
 * install, so this reads the snapshots recorded by the version middleware
 * (src/versions). The arrows step through history and apply each snapshot
 * as they go; stepping does not append new entries, so moving back and
 * forth leaves the history exactly as it was.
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

/** How long the preview shows its spinner before refetching. */
const REFRESH_DELAY = 3500;

const positionKey = (documentId: string) => `cms-version-index-${documentId}`;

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

const VersionsPanelContent = ({ documentId }: { documentId?: string }) => {
  const theme = useTheme() as unknown as { colors?: Record<string, string> };
  const { get, post } = useFetchClient();
  const [versions, setVersions] = React.useState<Version[] | null>(null);
  const [index, setIndex] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const accent = theme?.colors?.primary600 ?? "#e95420";

  const load = React.useCallback(async () => {
    if (!documentId) {
      return;
    }

    try {
      const response = await get(`/page-versions/${documentId}`);
      // The endpoint answers { data: Version[] }; the client types it as unknown.
      const body = response?.data as { data?: Version[] } | undefined;
      setVersions(body?.data ?? []);
      setError(null);
    } catch {
      setError("Could not load the history.");
    }
  }, [get, documentId]);

  React.useEffect(() => {
    load();
  }, [load]);

  // The page reloads after each step, so remember where we were.
  React.useEffect(() => {
    if (!documentId) {
      return;
    }

    try {
      const stored = window.sessionStorage.getItem(positionKey(documentId));
      setIndex(stored ? Number(stored) : 0);
    } catch {
      setIndex(0);
    }
  }, [documentId]);

  const step = async (delta: number) => {
    if (!versions || !documentId) {
      return;
    }

    const next = index + delta;

    if (next < 0 || next >= versions.length) {
      return;
    }

    setBusy(true);

    // Start the preview's spinner now; it refetches once the delay is up.
    window.dispatchEvent(new CustomEvent(PREVIEW_REFRESH_EVENT));

    try {
      // record=false: navigating history must not rewrite it.
      await post(
        `/page-versions/${versions[next].documentId}/restore?record=false`
      );

      try {
        window.sessionStorage.setItem(positionKey(documentId), String(next));
      } catch {
        // Losing the position is survivable; the content is applied.
      }

      // Reload so the form shows the applied version, after the preview
      // has had its moment.
      window.setTimeout(() => window.location.reload(), REFRESH_DELAY);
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
  const atNewest = index <= 0;
  const atOldest = index >= versions.length - 1;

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
          {versions.length - index} of {versions.length}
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
        {ACTION_LABELS[current.action] ?? current.action}
        {" · "}
        {formatWhen(current.createdAt)}
        {current.author ? (
          <span style={{ display: "block", opacity: 0.7 }}>
            {current.author}
          </span>
        ) : null}
        {atNewest ? (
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

export const VersionsPanel: PanelComponent = ({ model, documentId }) => {
  if (model !== "api::page.page") {
    return null;
  }

  return {
    title: "Version history",
    content: <VersionsPanelContent documentId={documentId} />,
  };
};

export default VersionsPanel;
