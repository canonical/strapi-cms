import * as React from "react";
import * as ReactDOM from "react-dom";
import { useTheme } from "styled-components";
import { useFetchClient } from "@strapi/strapi/admin";
import { unstable_useContentManagerContext as useContentManagerContext } from "@strapi/strapi/admin";


import {
  DOCUMENT_SAVED_EVENT,
  DOCUMENT_SAVING_EVENT,
} from "./documentEvents";
import {
  PREVIEW_ARM_TIMEOUT,
  PREVIEW_REFRESH_EVENT,
  PREVIEW_SETTLE_GRACE,
  PREVIEW_TYPING_DELAY,
} from "./previewEvents";
import type { PreviewPhase } from "./previewEvents";
import { useHoverToScroll } from "./previewFrame";

/**
 * A live preview docked to the right of the edit view.
 *
 * Mounted from the edit view header (`editView.right-links`) rather than
 * as a side panel, so there is no "Live preview" card taking up room in
 * the form column — the dock itself is the preview.
 *
 * While docked the layout is rearranged: the Entry and Preview cards move
 * above the form, the form goes full width, and the collection list is
 * hidden. All of it is undone on undock.
 *
 * The preview URL comes from the content-manager's own preview endpoint,
 * which runs the handler in config/admin.ts, so PREVIEW_TOKEN stays on
 * the server rather than being baked into the admin bundle.
 */

/** Logical widths the preview renders at, then scales down to fit. */
const VIEWPORTS = {
  mobile: { width: 390, height: 844, label: "Mobile" },
  // 768 sits inside Vanilla's medium band (620-1036px), so this shows
  // the tablet layout rather than the small or large one.
  tablet: { width: 768, height: 1024, label: "Tablet" },
  desktop: { width: 1280, height: 900, label: "Desktop" },
} as const;

type ViewportName = keyof typeof VIEWPORTS;

const SPINNER_STYLES = `
  @keyframes cms-preview-spin {
    to { transform: rotate(360deg); }
  }
`;

const PAGE_UID = "api::page.page";

/**
 * The types that have somewhere to preview to.
 *
 * Both are served by the website at an address of their own — a page by
 * its route, an engage page by its path — which is what the preview
 * handler in config/admin.ts turns into a URL.
 */
const PREVIEWABLE = [PAGE_UID, "api::engage-page.engage-page"];

const DOCKED_CLASS = "cms-preview-docked";
const CARD_ROW_CLASS = "cms-card-row";
const DOCK_STORAGE_KEY = "cms-preview-docked";
const PANEL_WIDTH = "50vw";


/**
 * `data-strapi-main-content` is set by the admin's own root layout, whose
 * two columns are the collection list and the main content. The `:not()`
 * guard matters: at narrow widths no collection list is rendered, making
 * the main content itself the first child — hiding that would blank the
 * page.
 */
const DOCK_STYLES = `
  body.${DOCKED_CLASS}
    :has(> [data-strapi-main-content])
    > *:first-child:not([data-strapi-main-content]) {
    display: none;
  }

  /*
   * The root layout is 'grid-template-columns: auto 1fr'. Hiding the
   * collection list above removes it as a grid item, which drops the
   * main content into the *auto* track — sized to its content — and
   * leaves the whole 1fr track empty beside it. Collapse to one track so
   * the main content spans the row.
   */
  body.${DOCKED_CLASS} :has(> [data-strapi-main-content]) {
    grid-template-columns: 1fr;
  }

  /*
   * The side cards, laid out as a row above the form.
   *
   * A rule rather than inline styles on each card, because the cards do
   * not all exist when the row is built: the review card is mounted
   * when the Pending approval tab opens, and inline styles can only
   * reach what is already there. Left unstyled it sized to its content
   * — a paragraph of text against two columns of buttons — and took the
   * row from the other two.
   *
   * The class goes on the grid item, which is always there, and the
   * :has() picks out whatever element actually holds the panels. Strapi
   * renders each one as an <aside>, one level down inside a column
   * Flex, but has moved them before now.
   */
  .${CARD_ROW_CLASS}:has(> aside),
  .${CARD_ROW_CLASS} > *:has(> aside) {
    align-items: stretch;
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    gap: 1.6rem;
    width: 100%;
  }

  .${CARD_ROW_CLASS}:has(> aside) > aside,
  .${CARD_ROW_CLASS} > *:has(> aside) > aside {
    flex: 1 1 0;
    min-width: 0;
  }
`;

/** The dock's width in pixels, from the vw value above. */
const dockWidth = () =>
  (window.innerWidth * parseFloat(PANEL_WIDTH)) / 100;

/**
 * Reserve the dock's space on the main content.
 *
 * Not a plain `padding-right: 50vw`: the main content's right edge does
 * not sit at the window's right edge — it stops ~123px short — so a
 * viewport-width padding reserves from the wrong origin and leaves that
 * much dead space between the form and the dock. Reserve only the part
 * of the dock that actually overlaps the element.
 */
const useReservedSpace = (isDocked: boolean) => {
  React.useEffect(() => {
    if (!isDocked) {
      return;
    }

    const main = document.querySelector(
      "[data-strapi-main-content]"
    ) as HTMLElement | null;

    if (!main) {
      return;
    }

    const original = main.style.paddingRight;

    const apply = () => {
      // How far the element's right edge already falls short of the dock.
      const overhang = window.innerWidth - main.getBoundingClientRect().right;
      main.style.paddingRight = `${Math.max(0, dockWidth() - overhang)}px`;
    };

    apply();

    window.addEventListener("resize", apply);

    return () => {
      window.removeEventListener("resize", apply);
      main.style.paddingRight = original;
    };
  }, [isDocked]);
};

const useDockStyles = (isDocked: boolean) => {
  React.useEffect(() => {
    if (!isDocked) {
      return;
    }

    const style = document.createElement("style");
    style.textContent = DOCK_STYLES;
    document.head.appendChild(style);
    document.body.classList.add(DOCKED_CLASS);

    return () => {
      style.remove();
      document.body.classList.remove(DOCKED_CLASS);
    };
  }, [isDocked]);
};

/**
 * Move the Entry / Preview cards above the form and let the form span the
 * full width.
 *
 * The edit view renders a two-column grid — the form at `col: 9`, the
 * side panels at `col: 3` — with no class or attribute to hang CSS off,
 * so the grid is found by shape: the only grid inside the main content
 * with exactly two children. Inline styles are saved and restored, so
 * undocking puts the layout back exactly as it was.
 */
/**
 * The colour behind the edit view, for anything that has to sit over it
 * opaquely. Walks up from the content until something actually paints,
 * because the nearer elements are all transparent.
 */
const pageBackground = (from: Element | null): string => {
  for (
    let element = from;
    element instanceof HTMLElement;
    element = element.parentElement
  ) {
    const colour = window.getComputedStyle(element).backgroundColor;

    if (colour && colour !== "transparent" && !colour.endsWith(", 0)")) {
      return colour;
    }
  }

  return "inherit";
};

/** The edit view's two-column grid: the form, and the cards beside it. */
const findEditGrid = () => {
  const main = document.querySelector("[data-strapi-main-content]");

  if (!main) {
    return null;
  }

  const grid = Array.from(main.querySelectorAll("*")).find(
    (element) =>
      element.children.length === 2 &&
      window.getComputedStyle(element).display === "grid"
  ) as HTMLElement | undefined;

  return grid ? { main, grid } : null;
};

const useStackedPanels = (isDocked: boolean) => {
  React.useEffect(() => {
    /** Style one grid, and hand back the way to put it as it was. */
    const dress = (main: Element, grid: HTMLElement) => {
      const [form, panels] = Array.from(grid.children) as HTMLElement[];
      const saved: Array<[HTMLElement, string]> = [];
      const classed: HTMLElement[] = [];

      const restyle = (element: HTMLElement, styles: Partial<CSSStyleDeclaration>) => {
        saved.push([element, element.style.cssText]);
        Object.assign(element.style, styles);
      };

      const undo = () => {
        saved.forEach(([element, cssText]) => {
          element.style.cssText = cssText;
        });
        classed.forEach((element) => element.classList.remove(CARD_ROW_CLASS));
      };

      // The cards stay put as the form scrolls past them, docked or not:
      // Publish, Save and the review decision are wanted at any depth in
      // a long page, and hunting back to the top for them is no way to
      // work. `alignSelf` is what makes it happen — a grid item stretches
      // to the row's full height by default, and a sticky box as tall as
      // what it would scroll against never moves. `background` matters
      // too: without it the form shows through from behind.
      restyle(panels, {
        alignSelf: "start",
        background: pageBackground(main),
        paddingBottom: "0.8rem",
        paddingTop: "0.8rem",
        position: "sticky",
        top: "0",
        zIndex: "2",
      });

      if (!isDocked) {
        return undo;
      }

      // Collapse the 12-column grid to a single column rather than trying
      // to override each child's span: the children carry `col: 9` and
      // `col: 3`, and leaving twelve tracks in place is what left the form
      // short of the dock with dead space beside it.
      restyle(grid, { gridTemplateColumns: "1fr", width: "100%" });

      // Lift any width cap between the grid and the main content. The edit
      // view constrains its content for readability at full width, which
      // keeps the form short of the dock no matter what the grid does.
      for (
        let ancestor = grid.parentElement;
        ancestor && ancestor !== main && ancestor instanceof HTMLElement;
        ancestor = ancestor.parentElement
      ) {
        restyle(ancestor, { maxWidth: "none", width: "auto" });
      }

      // ...and inside the grid too. The form panel caps its own width for
      // readable line lengths, which is right at full width but leaves a
      // gap beside the dock. Only the cap is removed — no widths are
      // forced — so the field layout inside is left to do its own thing.
      grid.querySelectorAll("*").forEach((element) => {
        if (
          element instanceof HTMLElement &&
          window.getComputedStyle(element).maxWidth !== "none"
        ) {
          restyle(element, { maxWidth: "none" });
        }
      });
      // The cards stay put as the form scrolls past them: Publish, Save
      // and the review decision are wanted at any depth in a long page,
      // and hunting back to the top for them is the whole reason this row
      // exists. `background` matters — without it the form shows through.
      restyle(panels, { gridColumn: "1 / -1", order: "1", width: "100%" });
      restyle(form, { gridColumn: "1 / -1", order: "2", width: "100%" });

      // The cards sit in a column inside the grid item, so turning the
      // item itself into a row is not enough. The stylesheet finds the
      // element that actually holds them; all this has to mark is the
      // grid item, which is here whether or not the cards are yet.
      panels.classList.add(CARD_ROW_CLASS);
      classed.push(panels);

      return undo;
    };

    let dressed: { grid: HTMLElement; undo: () => void } | null = null;
    let queued = 0;

    /**
     * Strapi rebuilds this grid when the document's status changes, and
     * the new nodes come back unstyled. Styling once at mount left the
     * cards and the form squeezed into half the width after a trip to
     * the Published tab, and nothing short of a reload put it right. So
     * the work is redone whenever the grid it was applied to is
     * replaced.
     */
    const apply = () => {
      const found = findEditGrid();

      if (!found) {
        dressed?.undo();
        dressed = null;
        return;
      }

      if (dressed?.grid === found.grid && found.grid.isConnected) {
        return;
      }

      dressed?.undo();
      dressed = { grid: found.grid, undo: dress(found.main, found.grid) };
    };

    const schedule = () => {
      if (queued) {
        return;
      }

      queued = window.requestAnimationFrame(() => {
        queued = 0;
        apply();
      });
    };

    apply();

    // childList only, deliberately: this hook works by setting inline
    // styles, and watching attributes would have it retrigger itself.
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(queued);
      dressed?.undo();
    };
  }, [isDocked]);
};

/**
 * The wrapper holding the Preview card's "Open preview" button, so the
 * dock toggle can sit beside it rather than under Publish/Save.
 *
 * The card is rendered by Strapi, not us, and appears after the document
 * loads — hence the observer rather than a one-off query. Returns null
 * until it exists, and the toggle falls back to its own mount point.
 */
const usePreviewCardSlot = () => {
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    const find = () => {
      const link = Array.from(document.querySelectorAll("a, button")).find(
        (element) => /open preview/i.test(element.textContent ?? "")
      );

      // Same node on every call, so this is a no-op re-render once found.
      setSlot((link?.parentElement as HTMLElement) ?? null);
    };

    find();

    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

  return slot;
};

/**
 * Collapses the page's settings fields — everything above the sections
 * dynamic zone — so the actual page content is reachable without
 * scrolling past title, route, SEO and the layout switches.
 *
 * The block is found by structure rather than by field name, so adding
 * or renaming a field does not break it: walk up from the form's first
 * label and take the highest ancestor that does *not* contain the "Add a
 * component" button. That is precisely the non-dynamic-zone fields.
 *
 * Strapi renders no header for that block, so one is inserted to hang
 * the toggle on, and removed again on unmount.
 */
const SETTINGS_STORAGE_KEY = "cms-settings-collapsed";

const CollapsibleSettings = () => {
  const theme = useTheme() as unknown as { colors?: Record<string, string> };
  const [container, setContainer] = React.useState<HTMLElement | null>(null);
  const [host, setHost] = React.useState<HTMLElement | null>(null);
  const [collapsed, setCollapsed] = React.useState(() => {
    try {
      return window.localStorage.getItem(SETTINGS_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });

  React.useEffect(() => {
    const header = document.createElement("div");
    header.dataset.cmsSettingsToggle = "true";

    const find = () => {
      const form = document.querySelector("form");
      const firstLabel = form?.querySelector("label");
      const addButton = form
        ? Array.from(form.querySelectorAll("button")).find((button) =>
            /add a component/i.test(button.textContent ?? "")
          )
        : undefined;

      if (!form || !firstLabel || !addButton) {
        return;
      }

      let found: HTMLElement | null = null;

      for (
        let element: HTMLElement | null = firstLabel;
        element && element !== form;
        element = element.parentElement
      ) {
        if (!element.contains(addButton)) {
          found = element;
        }
      }

      if (!found) {
        return;
      }

      // Already in place — bail out before touching the DOM, or the
      // observer would react to our own insertion forever.
      if (header.isConnected && header.nextElementSibling === found) {
        return;
      }

      found.parentElement?.insertBefore(header, found);
      setHost(header);
      setContainer((current) => (current === found ? current : found));
    };

    find();

    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      header.remove();
    };
  }, []);

  React.useEffect(() => {
    if (!container) {
      return;
    }

    const original = container.style.display;
    container.style.display = collapsed ? "none" : original;

    return () => {
      container.style.display = original;
    };
  }, [container, collapsed]);

  if (!host) {
    return null;
  }

  const toggle = () => {
    setCollapsed((value) => {
      try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, String(!value));
      } catch {
        // A blocked localStorage should not break the toggle.
      }

      return !value;
    });
  };

  // Matches the dynamic zone's component headers: a primary100 bar with
  // a 48px flex button in primary600, and a chevron that rotates.
  const accent = theme?.colors?.primary600 ?? "#c4471b";

  return ReactDOM.createPortal(
    <button
      type="button"
      onClick={toggle}
      aria-expanded={!collapsed}
      style={{
        alignItems: "center",
        background: theme?.colors?.primary100 ?? "#fdeee9",
        border: 0,
        borderRadius: "4px",
        color: accent,
        cursor: "pointer",
        display: "flex",
        fontSize: "1.4rem",
        fontWeight: 600,
        gap: "1.6rem",
        padding: "1.2rem 1.6rem",
        textAlign: "left",
        width: "100%",
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        width="1.2rem"
        height="1.2rem"
        fill="currentColor"
        style={{
          flexShrink: 0,
          transform: collapsed ? "rotate(-90deg)" : "none",
          transition: "transform 120ms ease",
        }}
      >
        <path d="m26.708 12.708-10 10a1 1 0 0 1-1.415 0l-10-10 1.414-1.415L16 20.585l9.293-9.292z" />
      </svg>
      Page settings
      <span style={{ fontWeight: 400, marginLeft: "auto", opacity: 0.75 }}>
        {collapsed ? "hidden" : "title, route, SEO, layout"}
      </span>
    </button>,
    host
  );
};

/**
 * When the preview asks the website for the page again.
 *
 * Typing is the only thing that wants a fixed wait: it is a burst, and
 * refreshing per keystroke would hammer the site. Everything else has a
 * moment it is actually finished, so it says so rather than being timed.
 *
 *   schedule()   a keystroke. Restarts the quiet period.
 *   refreshNow() something already done, like a save that has returned.
 *   arm()        something under way that will replace the document.
 *                The spinner goes up now; `contentArrived()` fires the
 *                refresh when the form has been rebuilt, and `settle()`
 *                gives up waiting shortly after the server is done when
 *                the content turned out to be identical.
 *
 * So the spinner lasts as long as the work does, rather than always
 * lasting the same few seconds.
 */
const usePreviewRefresh = (onRefresh: () => void) => {
  const [pending, setPending] = React.useState(false);
  const typing = React.useRef<number>();
  const ceiling = React.useRef<number>();
  const armed = React.useRef(false);
  const refresh = React.useRef(onRefresh);
  refresh.current = onRefresh;

  const grace = React.useRef<number>();

  const clearTimers = React.useCallback(() => {
    window.clearTimeout(typing.current);
    window.clearTimeout(ceiling.current);
    window.clearTimeout(grace.current);
  }, []);

  const refreshNow = React.useCallback(() => {
    armed.current = false;
    clearTimers();
    setPending(true);
    refresh.current();
  }, [clearTimers]);

  const schedule = React.useCallback(() => {
    setPending(true);
    window.clearTimeout(typing.current);
    typing.current = window.setTimeout(() => {
      refresh.current();
    }, PREVIEW_TYPING_DELAY);
  }, []);

  const arm = React.useCallback(() => {
    armed.current = true;
    setPending(true);
    clearTimers();
    ceiling.current = window.setTimeout(() => {
      if (armed.current) {
        refreshNow();
      }
    }, PREVIEW_ARM_TIMEOUT);
  }, [clearTimers, refreshNow]);

  /**
   * The new content has reached the form. This is the moment the preview
   * is waiting for: the form is what it renders from, so refreshing any
   * earlier would send the values that are about to be replaced.
   */
  const contentArrived = React.useCallback(() => {
    if (armed.current) {
      refreshNow();
    }
  }, [refreshNow]);

  /**
   * The server is done. The form may still be a moment behind, so give
   * it one; if nothing arrives, the content did not change and what is
   * in the form is already right.
   */
  const settle = React.useCallback(() => {
    if (!armed.current) {
      return;
    }

    window.clearTimeout(grace.current);
    grace.current = window.setTimeout(() => {
      if (armed.current) {
        refreshNow();
      }
    }, PREVIEW_SETTLE_GRACE);
  }, [refreshNow]);

  React.useEffect(() => clearTimers, [clearTimers]);

  return {
    pending,
    setPending,
    schedule,
    refreshNow,
    arm,
    contentArrived,
    settle,
  };
};

/** Typing anywhere in the edit form counts as activity. */
const useFormActivity = (onActivity: () => void) => {
  const activity = React.useRef(onActivity);
  activity.current = onActivity;

  React.useEffect(() => {
    const handler = (event: Event) => {
      const target = event.target as HTMLElement | null;

      // Ignore our own controls in the dock and the side panels.
      if (!target?.closest("form")) {
        return;
      }

      activity.current();
    };

    document.addEventListener("input", handler, true);

    return () => document.removeEventListener("input", handler, true);
  }, []);
};

const usePreviewUrl = (
  model: string,
  documentId: string | undefined,
  status: string
) => {
  const { get } = useFetchClient();
  const [url, setUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!documentId || !model) {
      return;
    }

    let cancelled = false;

    get(`/content-manager/preview/url/${model}`, {
      params: { documentId, status },
    })
      .then((response) => {
        if (!cancelled) {
          // The endpoint answers { data: { url } }; the client types the
          // body as unknown.
          const body = response?.data as { data?: { url?: string } } | undefined;
          setUrl(body?.data?.url ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUrl(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [get, model, documentId, status]);

  return url;
};

/**
 * Turn the values sitting in the edit form — including edits that have
 * not been saved — into a URL the website will render.
 *
 * The site renders server-side, so it cannot be handed a JSON patch the
 * way a client-rendered front end could. Instead the form's current
 * values are posted to /_cms/preview, which keeps them briefly and
 * answers with a key; the preview then loads the page with `?draft=`.
 *
 * Falls back to the plain preview URL whenever the form state is not
 * reachable or the post fails, so the preview degrades to showing the
 * saved draft rather than breaking.
 */
const useDraftPreviewUrl = (
  baseUrl: string | null,
  values: Record<string, unknown> | undefined
) => {

  const buildUrl = React.useCallback(async () => {
    if (!baseUrl) {
      return null;
    }

    const token = new URL(baseUrl).searchParams.get("preview");

    if (!values || !token) {
      return baseUrl;
    }

    try {
      const endpoint = new URL(baseUrl);
      endpoint.pathname = "/_cms/preview";
      endpoint.search = `?preview=${encodeURIComponent(token)}`;

      const response = await fetch(endpoint.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        return baseUrl;
      }

      const { draft } = (await response.json()) as { draft?: string };

      if (!draft) {
        return baseUrl;
      }

      const url = new URL(baseUrl);
      url.searchParams.set("draft", draft);

      return url.toString();
    } catch {
      return baseUrl;
    }
  }, [baseUrl, values]);

  return buildUrl;
};

/**
 * Measure the room available to the preview.
 *
 * The iframe is positioned absolutely so it is out of flow: an in-flow
 * ancestor of a 1280px iframe would grow to fit it and always report
 * 1280px, making the scale compute as 1 and never shrink anything.
 */
const useAvailableSize = () => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });

  React.useEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    const measure = () => {
      const box = element.getBoundingClientRect();
      setSize({ width: box.width, height: box.height });
    };

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return { ref, ...size };
};

const buttonStyle = (isActive: boolean): React.CSSProperties => ({
  background: isActive ? "#e95420" : "transparent",
  border: `1px solid ${isActive ? "#e95420" : "currentColor"}`,
  borderRadius: "2px",
  color: isActive ? "#fff" : "inherit",
  cursor: "pointer",
  fontSize: "1.1rem",
  padding: "0.3rem 0.9rem",
  whiteSpace: "nowrap",
});

const PreviewFrame = ({
  url,
  frameKey,
  viewport,
  isBusy,
  onLoaded,
}: {
  url: string;
  frameKey: string;
  viewport: ViewportName;
  isBusy: boolean;
  onLoaded: () => void;
}) => {
  const { width } = VIEWPORTS[viewport];
  const { ref, width: available, height: availableHeight } = useAvailableSize();

  // Scale to the dock's width, then make the iframe as tall as that
  // scale needs to fill the dock. Using a fixed logical height instead
  // would leave dead space below whenever width is the limiting axis.
  const scale = available > 0 ? Math.min(1, available / width) : 0;
  const height = scale > 0 ? Math.round(availableHeight / scale) : 0;

  return (
    <div
      ref={ref}
      style={{
        background: "rgba(128,128,128,0.08)",
        flex: 1,
        minHeight: 0,
        overflow: "hidden",
        position: "relative",
        width: "100%",
      }}
    >
      {scale > 0 && height > 0 ? (
        <iframe
          key={frameKey}
          src={url}
          title="Live preview"
          onLoad={onLoaded}
          style={{
            border: 0,
            height,
            left: Math.max(0, (available - width * scale) / 2),
            position: "absolute",
            top: 0,
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
            width,
          }}
        />
      ) : null}

      {isBusy ? (
        <div
          aria-live="polite"
          aria-label="Updating the preview"
          style={{
            alignItems: "center",
            background: "rgba(0, 0, 0, 0.35)",
            display: "flex",
            inset: 0,
            justifyContent: "center",
            position: "absolute",
          }}
        >
          <span
            style={{
              animation: "cms-preview-spin 800ms linear infinite",
              border: "3px solid rgba(233, 84, 32, 0.25)",
              borderRadius: "50%",
              borderTopColor: "#e95420",
              display: "block",
              height: "3.2rem",
              width: "3.2rem",
            }}
          />
        </div>
      ) : null}
    </div>
  );
};

const LivePreview = () => {
  const theme = useTheme() as unknown as { colors?: Record<string, string> };
  const context = useContentManagerContext() as unknown as {
    model?: string;
    id?: string;
    document?: { updatedAt?: string };
    form?: { values?: Record<string, unknown> };
  };

  const model = context?.model ?? "";
  const documentId = context?.id;
  const page = context?.document;
  // The edit form's live state, including edits not yet saved. Read from
  // the context we already consume rather than a second `useForm`: that
  // hook took down the whole panel column when it was added here.
  const formValues = context?.form?.values;

  const [viewport, setViewport] = React.useState<ViewportName>("desktop");
  const [nonce, setNonce] = React.useState(0);
  const [isDocked, setIsDocked] = React.useState(() => {
    try {
      return window.localStorage.getItem(DOCK_STORAGE_KEY) !== "false";
    } catch {
      return true;
    }
  });

  const url = usePreviewUrl(model, documentId, "draft");
  const previewCardSlot = usePreviewCardSlot();

  const [frameUrl, setFrameUrl] = React.useState<string | null>(null);
  // Unsaved edits are rendered by POSTing the form to /_cms/preview,
  // which builds a page from them. That endpoint only knows pages, so
  // an engage page previews what is saved rather than what is typed.
  const buildDraftUrl = useDraftPreviewUrl(
    url,
    // Both previewable collections render from posted form values, so
    // both get a preview that updates as someone types.
    PREVIEWABLE.includes(model) ? formValues : undefined
  );

  const {
    pending,
    setPending,
    schedule,
    refreshNow,
    arm,
    contentArrived,
    settle,
  } = usePreviewRefresh(
      React.useCallback(async () => {
        // Resolve the URL at the moment of refresh, so it carries
        // whatever is in the form right now rather than whatever was
        // there when the refresh was asked for.
        setFrameUrl(await buildDraftUrl());
        setNonce((value) => value + 1);
      }, [buildDraftUrl])
    );

  // Show the saved draft until the first refresh resolves.
  React.useEffect(() => {
    setFrameUrl(url);
  }, [url]);

  // Typing is a burst, so it waits for quiet.
  useFormActivity(schedule);

  // A save covers the whole round trip: the spinner goes up when the
  // write leaves, and the preview fetches the page once the write has
  // landed and the website's cache has been purged with it.
  React.useEffect(() => {
    window.addEventListener(DOCUMENT_SAVING_EVENT, arm);
    window.addEventListener(DOCUMENT_SAVED_EVENT, settle);

    return () => {
      window.removeEventListener(DOCUMENT_SAVING_EVENT, arm);
      window.removeEventListener(DOCUMENT_SAVED_EVENT, settle);
    };
  }, [arm, settle]);

  // The form has been replaced — the saved or restored content has
  // arrived. If the preview was waiting for exactly that, this is the
  // moment to fetch the page: the form is what it renders from.
  const firstValues = React.useRef(true);

  React.useEffect(() => {
    if (firstValues.current) {
      firstValues.current = false;
      return;
    }

    contentArrived();
  }, [formValues, contentArrived]);

  React.useEffect(() => {
    const handler = (event: Event) => {
      const phase = (event as CustomEvent<{ phase?: PreviewPhase }>).detail
        ?.phase;

      if (phase === "arm") {
        arm();
      } else if (phase === "settle") {
        settle();
      } else {
        refreshNow();
      }
    };

    window.addEventListener(PREVIEW_REFRESH_EVENT, handler);

    return () => window.removeEventListener(PREVIEW_REFRESH_EVENT, handler);
  }, [arm, refreshNow, settle]);

  // The spinner stays up past the delay, until the new page has painted.
  React.useEffect(() => {
    const style = document.createElement("style");
    style.textContent = SPINNER_STYLES;
    document.head.appendChild(style);

    return () => style.remove();
  }, []);
  const canDock = Boolean(url) && PREVIEWABLE.includes(model);

  const isShowingDock = isDocked && canDock;

  useDockStyles(isShowingDock);
  useReservedSpace(isShowingDock);
  useStackedPanels(isShowingDock);

  // Reading down the form moves the page beside it: resting on a
  // section scrolls the preview to it and outlines it there.
  useHoverToScroll(isShowingDock);

  const toggleDock = () => {
    setIsDocked((docked) => {
      try {
        window.localStorage.setItem(DOCK_STORAGE_KEY, String(!docked));
      } catch {
        // A blocked localStorage should not break the preview.
      }

      return !docked;
    });
  };

  if (!PREVIEWABLE.includes(model)) {
    return null;
  }

  const collapsibles = <CollapsibleSettings />;

  // The settings toggle is useful whether or not a preview exists.
  if (!url) {
    return collapsibles;
  }

  const previewUrl = frameUrl ?? url;
  const frameKey = `${previewUrl}-${page?.updatedAt ?? ""}-${nonce}`;

  const toggle = (
    <button
      type="button"
      onClick={toggleDock}
      style={{
        ...buttonStyle(isShowingDock),
        ...(previewCardSlot
          ? { marginTop: "0.8rem", padding: "0.5rem", width: "100%" }
          : {}),
      }}
    >
      {isShowingDock ? "Hide preview" : "Show preview"}
    </button>
  );

  return (
    <>
      {collapsibles}
      {previewCardSlot
        ? ReactDOM.createPortal(toggle, previewCardSlot)
        : toggle}

      {isShowingDock
        ? ReactDOM.createPortal(
            <aside
              aria-label="Live preview"
              style={{
                background: theme?.colors?.neutral100 ?? "#202020",
                borderLeft: `1px solid ${theme?.colors?.neutral200 ?? "#373737"}`,
                bottom: 0,
                display: "flex",
                flexDirection: "column",
                gap: "0.8rem",
                padding: "0.8rem",
                position: "fixed",
                right: 0,
                top: 0,
                width: PANEL_WIDTH,
                zIndex: 5,
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.8rem" }}>
                {(Object.keys(VIEWPORTS) as ViewportName[]).map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setViewport(name)}
                    style={buttonStyle(viewport === name)}
                  >
                    {VIEWPORTS[name].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    // An explicit click refetches at once; only the
                    // automatic triggers wait.
                    setPending(true);
                    setNonce((value) => value + 1);
                  }}
                  style={buttonStyle(false)}
                >
                  Refresh
                </button>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ ...buttonStyle(false), textDecoration: "none" }}
                >
                  Open in a tab
                </a>
              </div>

              <PreviewFrame
                url={previewUrl}
                frameKey={frameKey}
                viewport={viewport}
                isBusy={pending}
                onLoaded={() => setPending(false)}
              />
            </aside>,
            document.body
          )
        : null}
    </>
  );
};

export default LivePreview;
export { LivePreview };
