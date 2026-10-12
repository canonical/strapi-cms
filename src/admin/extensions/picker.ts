import * as React from "react";

/**
 * Strapi's component picker, as the DOM gives it to us.
 *
 * The panel that "Add a component to sections" opens has no injection
 * zone, so everything the CMS puts in it — the saved-components tile,
 * the search box — has to be found in the DOM and kept there by an
 * observer. The finding lives here, once, so the two cannot drift
 * apart the next time Strapi changes the markup around them.
 *
 * Nothing here selects on a class name: those are generated
 * styled-components hashes that change between builds. What is stable
 * is the panel's own heading, the grid each category lays its tiles
 * out in, and the accordion trigger a category is opened by.
 */

type Attribute = { type?: string; components?: string[] };

export type DynamicZone = { name: string; allowed: string[] };

/** The picker's heading, which is all there is to find the panel by. */
const PICKER_LABEL = "Pick one component";

/** What Strapi's "Add a component" toggle reads while the panel is open. */
const CLOSE_LABEL = "Close";

/** The edit view's dynamic zone: its field name and what it accepts. */
export const dynamicZoneOf = (context: {
  contentType?: { attributes?: Record<string, Attribute> };
}): DynamicZone | null => {
  const found = Object.entries(context?.contentType?.attributes ?? {}).find(
    ([, attribute]) => attribute.type === "dynamiczone"
  );

  return found ? { name: found[0], allowed: found[1].components ?? [] } : null;
};

/** The open picker panel, or null while it is closed. */
export const pickerPanel = () => {
  const heading = Array.from(
    document.querySelectorAll<HTMLElement>("span, p")
  ).find((element) => element.textContent?.trim() === PICKER_LABEL);

  // The heading sits in a Flex of its own, inside the panel.
  return heading?.parentElement?.parentElement ?? null;
};

/** The grid each open category lays its tiles out in. */
export const tileGrids = (panel: HTMLElement) =>
  Array.from(panel.querySelectorAll<HTMLElement>("*")).filter(
    (element) =>
      getComputedStyle(element).display === "grid" &&
      element.querySelector("button")
  );

/**
 * The category a grid belongs to: the nearest ancestor that also holds
 * the accordion trigger it is opened by, so hiding that hides the
 * category's heading along with its tiles.
 */
export const categoryOf = (grid: HTMLElement) => {
  let node = grid.parentElement;

  while (node) {
    if (node.querySelector("button[aria-expanded]")) {
      return node;
    }

    node = node.parentElement;
  }

  return null;
};

/**
 * Closes the panel.
 *
 * Found by the toggle's own label rather than by walking up from
 * anything we added: our slots sit several levels inside the panel,
 * and a relative path from one would break the next time Strapi
 * changes the markup around it.
 */
export const closePicker = () => {
  Array.from(document.querySelectorAll<HTMLButtonElement>("button"))
    .find((button) => button.textContent?.trim() === CLOSE_LABEL)
    ?.click();
};

/**
 * One observer for every slot, rather than one each.
 *
 * It fires on every DOM change anywhere in the admin — which includes
 * each keystroke in the form behind the panel — and finding the panel
 * means a query across the page. So the panel is looked up once per
 * change and handed to everyone watching, however many there are.
 */
const watchers = new Set<(panel: HTMLElement | null) => void>();

let observer: MutationObserver | null = null;

const watch = (watcher: (panel: HTMLElement | null) => void) => {
  watchers.add(watcher);

  if (!observer) {
    observer = new MutationObserver(() => {
      const panel = pickerPanel();

      for (const each of watchers) {
        each(panel);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  return () => {
    watchers.delete(watcher);

    if (watchers.size === 0 && observer) {
      observer.disconnect();
      observer = null;
    }
  };
};

/**
 * A div of our own inside the panel, for as long as the panel is open.
 *
 * `attach` says where the slot goes and answers whether it could be
 * placed. It runs again whenever the DOM changes, so the slot comes
 * back when the panel is closed and opened again.
 */
export const usePickerSlot = (
  enabled: boolean,
  name: string,
  attach: (panel: HTMLElement, slot: HTMLElement) => boolean
) => {
  const [host, setHost] = React.useState<HTMLElement | null>(null);

  // Read long after this render, by the observer above.
  const place = React.useRef(attach);
  place.current = attach;

  React.useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const slot = document.createElement("div");
    slot.dataset.cms = name;

    const find = (panel: HTMLElement | null) => {
      if (!panel) {
        setHost(null);
        return;
      }

      // Already in place — bail out before touching the DOM, or the
      // observer would react to our own insertion forever.
      if (slot.isConnected && panel.contains(slot)) {
        return;
      }

      setHost(place.current(panel, slot) ? slot : null);
    };

    find(pickerPanel());

    const stop = watch(find);

    return () => {
      stop();
      slot.remove();
      setHost(null);
    };
  }, [enabled, name]);

  return host;
};
