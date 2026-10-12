import * as React from "react";

/**
 * Talking to the framed preview.
 *
 * The page inside the iframe listens for a small set of messages —
 * the protocol is written out at the top of
 * `renderer/static/js/src/cms-preview.js`. Two surfaces send them: the
 * live preview in the edit view and the review screen. What both need
 * lives here.
 */

/** Outline a section in the preview, and optionally scroll to it. */
export const HIGHLIGHT_MESSAGE = "cmsHighlight";

/**
 * How long a pointer rests on a section before the preview scrolls.
 *
 * The outline is immediate and the scroll is not: sweeping a pointer
 * down a list crosses every section on the way to the one you want,
 * and scrolling on each would throw the page around. Waiting a moment
 * means only the one you settle on moves it.
 */
export const HOVER_SCROLL_DELAY = 250;

/** The live preview's iframe, or null while the dock is closed. */
export const previewFrame = () =>
  document.querySelector<HTMLIFrameElement>(
    'aside[aria-label="Live preview"] iframe'
  );

/** Send the framed page a message, if it is there to hear it. */
export const tellPreview = (message: Record<string, unknown>) =>
  previewFrame()?.contentWindow?.postMessage(message, "*");

/**
 * The edit form's dynamic zone: the `ol` whose `li`s are the sections,
 * in the order the CMS holds them.
 *
 * Found by the description Strapi attaches to it for its drag and
 * drop, which makes it the one list on the page carrying one — the
 * `ol` a relation field renders has no `aria-describedby`. The
 * outermost, so a repeatable component nested inside a section is
 * never mistaken for the zone itself.
 */
export const sectionList = () =>
  Array.from(
    document.querySelectorAll<HTMLOListElement>("ol[aria-describedby]")
  ).find((list) => !list.parentElement?.closest("li")) ?? null;

/** The row a pointer is in, or null when it is outside the list. */
const rowAt = (list: HTMLOListElement, node: Node | null) => {
  if (!node || !list.contains(node)) {
    return null;
  }

  let current: HTMLElement | null =
    node instanceof HTMLElement ? node : node.parentElement;

  while (current && current.parentElement !== list) {
    current = current.parentElement;
  }

  return current;
};

/**
 * Hovering a section in the edit form scrolls the preview to it.
 *
 * The form is a column of collapsed accordions, and a long page is a
 * lot of them; this makes reading down the form move the page beside
 * it, so the two stay in step without anything to click.
 *
 * It listens on the document rather than on the list, because Strapi
 * replaces the list on every edit and a listener bound to it would
 * last until the next keystroke. `pointerover` fires only when the
 * pointer crosses into a different element, so this is quiet while a
 * pointer is still, and moving out of the list clears the outline
 * without needing a leave event of its own.
 *
 * The index is the row's place in the list, which is the number the
 * renderer marks each section with — `section.position` for a page,
 * the block's place in the zone for an engage page.
 */
export const useHoverToScroll = (enabled: boolean) => {
  React.useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let list: HTMLOListElement | null = null;
    let showing: number | null = null;
    let timer = 0;

    const highlight = (index: number | null, scroll: boolean) =>
      tellPreview({ type: HIGHLIGHT_MESSAGE, index, scroll });

    // Looked up again only once the list we had has been replaced,
    // which keeps a pointer move from querying the page every time.
    const sections = () => {
      if (!list?.isConnected) {
        list = sectionList();
      }

      return list;
    };

    const over = (event: PointerEvent) => {
      const found = sections();

      if (!found) {
        return;
      }

      const row = rowAt(found, event.target as Node | null);
      const index = row ? Array.from(found.children).indexOf(row) : null;

      // Crossing between elements inside the same section is not a
      // move to a different section.
      if (index === showing) {
        return;
      }

      showing = index;
      window.clearTimeout(timer);
      highlight(index, false);

      if (index !== null) {
        timer = window.setTimeout(
          () => highlight(index, true),
          HOVER_SCROLL_DELAY
        );
      }
    };

    document.addEventListener("pointerover", over);

    return () => {
      document.removeEventListener("pointerover", over);
      window.clearTimeout(timer);
      highlight(null, false);
    };
  }, [enabled]);
};
