import * as React from "react";
import * as ReactDOM from "react-dom";
import { unstable_useContentManagerContext as useContentManagerContext } from "@strapi/strapi/admin";
import { Box, Searchbar, Typography } from "@strapi/design-system";

import {
  categoryOf,
  dynamicZoneOf,
  tileGrids,
  usePickerSlot,
} from "./picker";

/**
 * A search box in the "Pick one component" panel.
 *
 * A page's dynamic zone offers thirty-odd sections, laid out as a grid
 * you read rather than scan, so finding the one you want means going
 * over every tile. The box narrows the grid as you type.
 *
 * It filters Strapi's own tiles by hiding the rest, rather than
 * drawing a grid of our own. That matters for more than looks: a tile
 * keeps Strapi's click, so a section added from a narrowed grid lands
 * exactly where it would have — at the end, or above or below the
 * section the picker was opened from — and a tile added to the picker
 * later is filtered without this knowing it exists.
 */

const SearchBox = ({ panel }: { panel: HTMLElement }) => {
  const [query, setQuery] = React.useState("");
  const [nothing, setNothing] = React.useState(false);

  const wanted = query.trim().toLowerCase();

  React.useEffect(() => {
    const show = (element: HTMLElement, visible: boolean) => {
      element.style.display = visible ? "" : "none";
    };

    const apply = () => {
      let shown = 0;

      for (const grid of tileGrids(panel)) {
        let here = 0;

        for (const tile of Array.from(grid.children) as HTMLElement[]) {
          // The tile's label is its only text, so there is nothing to
          // read out of it more precisely than this — and matching the
          // label is what someone typing into the box is doing too.
          const matches =
            !wanted || (tile.textContent ?? "").toLowerCase().includes(wanted);

          show(tile, matches);
          here += matches ? 1 : 0;
        }

        // A category with nothing left in it goes too, heading and
        // all, rather than standing over an empty grid.
        const category = categoryOf(grid);

        if (category) {
          show(category, !wanted || here > 0);
        }

        shown += here;
      }

      setNothing(Boolean(wanted) && shown === 0);
    };

    apply();

    // childList only: `apply` writes inline styles, and watching
    // attributes as well would have the observer react to its own work.
    const observer = new MutationObserver(apply);
    observer.observe(panel, { childList: true, subtree: true });

    return () => {
      observer.disconnect();

      // Put the panel back as it was, in case this unmounts while the
      // panel is still open.
      for (const grid of tileGrids(panel)) {
        for (const tile of Array.from(grid.children) as HTMLElement[]) {
          show(tile, true);
        }

        const category = categoryOf(grid);

        if (category) {
          show(category, true);
        }
      }
    };
  }, [panel, wanted]);

  return (
    <div
      // Strapi's edit form is the DOM ancestor here: Enter in the
      // search box would otherwise submit it, saving the page.
      onKeyDown={(event: React.KeyboardEvent) => {
        if (event.key === "Enter") {
          event.preventDefault();
        }
      }}
    >
      <Searchbar
        name="cms-component-search"
        value={query}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
          setQuery(event.target.value)
        }
        onClear={() => setQuery("")}
        clearLabel="Clear the search"
        placeholder="Search components"
        autoFocus
      >
        Search components
      </Searchbar>

      {nothing ? (
        <Box paddingTop={2}>
          <Typography variant="pi" textColor="neutral600">
            No component matches “{query.trim()}”.
          </Typography>
        </Box>
      ) : null}
    </div>
  );
};

export const ComponentSearch = () => {
  const context = useContentManagerContext() as unknown as {
    contentType?: { attributes?: Record<string, { type?: string }> };
  };

  // Every dynamic zone, not only the ones the CMS adds to: the panel
  // is the same panel whatever is being edited.
  const enabled = Boolean(dynamicZoneOf(context));

  const host = usePickerSlot(
    enabled,
    "componentSearch",
    React.useCallback((panel: HTMLElement, slot: HTMLElement) => {
      const grid = tileGrids(panel)[0];

      // The panel's own child that holds the accordion, so the box
      // lands between the heading and the categories rather than
      // inside one of them.
      const categories = grid
        ? Array.from(panel.children).find((child) => child.contains(grid))
        : undefined;

      if (!categories) {
        return false;
      }

      panel.insertBefore(slot, categories);

      return true;
    }, [])
  );

  const panel = host?.parentElement ?? null;

  return host && panel
    ? ReactDOM.createPortal(<SearchBox panel={panel} />, host)
    : null;
};

export default ComponentSearch;
