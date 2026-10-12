import * as React from "react";
import * as ReactDOM from "react-dom";
import {
  unstable_useContentManagerContext as useContentManagerContext,
  useFetchClient,
  useNotification,
} from "@strapi/strapi/admin";
import {
  Button,
  Combobox,
  ComboboxOption,
  Field,
  Flex,
  Modal,
  Typography,
} from "@strapi/design-system";
import { Stack } from "@strapi/icons";
import { styled } from "styled-components";
import {
  forForm,
  withTempKeys,
  type Attribute,
  type ComponentSchema,
  type Row,
} from "./formValues";

import { closePicker, dynamicZoneOf, tileGrids, usePickerSlot } from "./picker";

/**
 * Saving a section, and adding a saved one to another page.
 *
 * Two additions to Strapi's own dynamic zone, neither of which has an
 * injection zone: "Save as component" in each section's ⋯ menu, and
 * "Add saved component" at the top of the "Pick one component" panel
 * that "Add a component to sections" opens. Both are found in the DOM
 * and kept there by an observer, the way the review tab is.
 *
 * Unlike the review screen, which is a surface of its own, these sit
 * inside Strapi's menu and picker, so they are built from Strapi's
 * design system to look like the parts around them.
 *
 * Adding one goes through the form's own addFieldRow — the call the
 * picker itself makes — so the new section is unsaved until Save is
 * pressed, opens the way a new section does, and is from then on an
 * ordinary section with no tie to the saved one. See src/saved-components.
 */

/** The collections whose sections can be saved and added to. */
const MODELS = new Set(["api::page.page", "api::engage-page.engage-page"]);

/** Strapi's own labels, which is all there is to find its parts by. */
const ABOVE_LABEL = /^add component above$/i;
const BELOW_LABEL = /^add component below$/i;

const MENU_ITEM_LABEL = "Save as component";

/** The tile's own label, in Strapi's component grid. */
const TILE_LABEL = "Saved components";

/**
 * The hover and focus states a tile has. Copied from the picker's own
 * `ComponentBox`, through the theme rather than as colours, so the tile
 * lights up the same way its neighbours do in either theme.
 */
const Tile = styled(Flex)`
  color: ${({ theme }) => theme.colors.neutral600};
  cursor: pointer;

  @media (prefers-reduced-motion: no-preference) {
    transition: color 120ms ${({ theme }) => theme.motion.easings.easeOutQuad};
  }

  &:focus,
  &:hover {
    border: 1px solid ${({ theme }) => theme.colors.primary200};
    background: ${({ theme }) => theme.colors.primary100};
    color: ${({ theme }) => theme.colors.primary600};
  }
`;

type Listed = {
  documentId: string;
  name: string;
  component: string;
  author?: string;
};

type Context = {
  model?: string;
  components?: Record<string, ComponentSchema>;
  contentType?: { attributes?: Record<string, Attribute> };
  form?: {
    values?: Row;
    disabled?: boolean;
    addFieldRow?: (field: string, value: unknown, addAtIndex?: number) => void;
  };
};

type FetchError = { response?: { data?: { error?: { message?: string } } } };

const messageOf = (error: unknown) =>
  (error as FetchError)?.response?.data?.error?.message;

const displayNameOf = (
  components: Record<string, ComponentSchema>,
  uid: string
) => components[uid]?.info?.displayName ?? uid;

/**
 * A name to start from: what the section's header says, e.g. "Tiered
 * list - Predictable .NET release cadence". The first text field with
 * something in it stands in for the header's title.
 */
const suggestName = (
  components: Record<string, ComponentSchema>,
  uid: string,
  section: Row
) => {
  const title = Object.entries(components[uid]?.attributes ?? {})
    .filter(([, attribute]) => attribute.type === "string")
    .map(([name]) => section?.[name])
    .find((value) => typeof value === "string" && value.trim());

  const kind = displayNameOf(components, uid);

  return title ? `${kind} - ${String(title).trim()}` : kind;
};

/**
 * Puts "Save as component" in every dynamic-zone section's ⋯ menu.
 *
 * The menu is a Radix dropdown, portalled to the body when it opens.
 * It is told apart from every other menu by its "Add component above"
 * and "Add component below" items, and its section is found through
 * its trigger: the content is labelled by the trigger's id, and the
 * trigger sits in the section's <li>.
 *
 * The item is a copy of "Add component below", so it has the menu's
 * own styling. Radix never knew it existed, so it is outside the
 * menu's keyboard navigation, and highlighting on hover is done here.
 */
const useSaveMenuItem = (
  enabled: boolean,
  onChoose: (index: number) => void
) => {
  const choose = React.useRef(onChoose);
  choose.current = onChoose;

  React.useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    /**
     * Close the menu, then act. Escape is how a person closes it, and
     * it waits for the menu to be gone so the dialog that opens next
     * does not get the Escape too. A submenu left open takes a second.
     */
    const closeThen = (menu: HTMLElement, then: () => void) => {
      let tries = 0;

      const step = () => {
        if (!menu.isConnected || tries >= 10) {
          then();
          return;
        }

        if (tries % 3 === 0) {
          document.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
          );
        }

        tries += 1;
        window.setTimeout(step, 30);
      };

      step();
    };

    const attach = () => {
      const menus = Array.from(
        document.querySelectorAll<HTMLElement>('[role="menu"]')
      );

      for (const menu of menus) {
        if (menu.querySelector("[data-cms-save-component]")) {
          continue;
        }

        const items = Array.from(
          menu.querySelectorAll<HTMLElement>('[role="menuitem"]')
        );

        const label = (element: HTMLElement) =>
          element.textContent?.trim() ?? "";

        const below = items.find((item) => BELOW_LABEL.test(label(item)));

        if (!below || !items.some((item) => ABOVE_LABEL.test(label(item)))) {
          continue;
        }

        const trigger = document.getElementById(
          menu.getAttribute("aria-labelledby") ?? ""
        );

        if (!trigger?.closest("li")) {
          continue;
        }

        const item = below.cloneNode(true) as HTMLElement;

        // Everything that made it a submenu trigger, and Radix's claim
        // on it as one of the menu's items.
        for (const attribute of [
          "id",
          "aria-haspopup",
          "aria-expanded",
          "aria-controls",
          "data-state",
          "data-highlighted",
          "data-radix-collection-item",
        ]) {
          item.removeAttribute(attribute);
        }

        item.querySelectorAll("svg").forEach((icon) => icon.remove());

        // The label is the first piece of text; the rest goes.
        const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
        let first = true;

        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          node.textContent = first ? MENU_ITEM_LABEL : "";
          first = false;
        }

        if (first) {
          item.textContent = MENU_ITEM_LABEL;
        }

        item.setAttribute("data-cms-save-component", "true");
        item.tabIndex = -1;

        item.addEventListener("pointerenter", () =>
          item.setAttribute("data-highlighted", "")
        );
        item.addEventListener("pointerleave", () =>
          item.removeAttribute("data-highlighted")
        );

        item.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();

          // Found again now rather than when the menu opened, in case
          // the list has moved underneath it since.
          const section = trigger.closest("li");
          const list = section?.parentElement;

          if (!section || !list) {
            return;
          }

          const index = Array.from(list.children).indexOf(section);

          closeThen(menu, () => choose.current(index));
        });

        below.after(item);
      }
    };

    attach();

    const observer = new MutationObserver(attach);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      document
        .querySelectorAll("[data-cms-save-component]")
        .forEach((item) => item.remove());
    };
  }, [enabled]);
};

const SaveDialog = ({
  uid,
  section,
  components,
  onClose,
}: {
  uid: string;
  section: Row;
  components: Record<string, ComponentSchema>;
  onClose: () => void;
}) => {
  const { post } = useFetchClient();
  const { toggleNotification } = useNotification();

  const [name, setName] = React.useState(() =>
    suggestName(components, uid, section)
  );
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const save = async () => {
    const trimmed = name.trim();

    if (!trimmed || busy) {
      return;
    }

    setBusy(true);
    setProblem(null);

    try {
      await post("/saved-components", {
        name: trimmed,
        component: uid,
        data: section,
      });

      toggleNotification({
        type: "success",
        message: `Saved "${trimmed}". Add it to any page from "Add a component", then "Add saved component".`,
      });

      onClose();
    } catch (error) {
      setProblem(messageOf(error) ?? "Could not save it. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal.Root open onOpenChange={(open) => (!open && !busy ? onClose() : null)}>
      <Modal.Content>
        <form
          onSubmit={(event) => {
            // The edit view's own form is an ancestor in the React tree,
            // and would take this submit as a save of the page.
            event.preventDefault();
            event.stopPropagation();
            void save();
          }}
        >
          <Modal.Header>
            <Modal.Title>{MENU_ITEM_LABEL}</Modal.Title>
          </Modal.Header>

          <Modal.Body>
            <Field.Root
              name="cms-saved-component-name"
              error={problem ?? undefined}
              hint="Saves a copy of this section as it is now, unsaved changes included. Adding it to a page copies it again, so later changes stay on that page."
            >
              <Field.Label>Name</Field.Label>
              <Field.Input
                autoFocus
                value={name}
                onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                  setName(event.target.value)
                }
              />
              <Field.Hint />
              <Field.Error />
            </Field.Root>
          </Modal.Body>

          <Modal.Footer>
            <Modal.Close>
              <Button type="button" variant="tertiary" disabled={busy}>
                Cancel
              </Button>
            </Modal.Close>
            <Button type="submit" loading={busy} disabled={!name.trim()}>
              Save
            </Button>
          </Modal.Footer>
        </form>
      </Modal.Content>
    </Modal.Root>
  );
};

const SavedComponentPicker = ({
  allowed,
  components,
  onInsert,
}: {
  allowed: string[];
  components: Record<string, ComponentSchema>;
  onInsert: (uid: string, data: Row, name: string) => void;
}) => {
  const { get } = useFetchClient();

  const [open, setOpen] = React.useState(false);
  const [saved, setSaved] = React.useState<Listed[] | null>(null);
  const [chosen, setChosen] = React.useState<string | undefined>(undefined);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  // Fetched each time it opens, so one saved a moment ago is there.
  React.useEffect(() => {
    if (!open) {
      return undefined;
    }

    let cancelled = false;

    setSaved(null);
    setProblem(null);

    get("/saved-components")
      .then((response) => {
        if (!cancelled) {
          setSaved(((response?.data as { data?: Listed[] })?.data ?? []) as Listed[]);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setSaved([]);
          setProblem(messageOf(error) ?? "Could not load the saved components.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, get]);

  const fitting = React.useMemo(
    () => (saved ?? []).filter((entry) => allowed.includes(entry.component)),
    [saved, allowed]
  );

  const insert = async () => {
    const entry = fitting.find((candidate) => candidate.documentId === chosen);

    if (!entry || busy) {
      return;
    }

    setBusy(true);
    setProblem(null);

    try {
      const response = await get(`/saved-components/${entry.documentId}`);
      const found = (response?.data as { data?: { component: string; data: Row } })
        ?.data;

      if (!found) {
        throw new Error();
      }

      onInsert(found.component, found.data ?? {}, entry.name);
    } catch (error) {
      setProblem(messageOf(error) ?? "Could not add it. Try again.");
      setBusy(false);
    }
  };

  // One of Strapi's own tiles, restated. The picker builds a tile from
  // a `ComponentBox` and a `ComponentIcon`, neither of which the
  // content-manager exports, so both are rebuilt here from the same
  // design-system props and the same values — a circular disc above a
  // bold label. Sitting in the picker's grid, anything less than that
  // reads as a foreign button rather than one more thing to add.
  const tile = (
    <Tile
      tag="button"
      type="button"
      onClick={() => setOpen(true)}
      background="neutral100"
      justifyContent="center"
      hasRadius
      height="8.4rem"
      width="100%"
      shrink={0}
      borderColor="neutral200"
    >
      <Flex
        direction="column"
        gap={1}
        alignItems="center"
        justifyContent="center"
        width="100%"
        paddingLeft={2}
        paddingRight={2}
      >
        <Flex
          alignItems="center"
          justifyContent="center"
          height={8}
          width={8}
          background="primary200"
          color="currentColor"
          borderRadius="50%"
        >
          <Stack height="2rem" width="2rem" />
        </Flex>
        <Typography variant="pi" fontWeight="bold" ellipsis width="100%">
          {TILE_LABEL}
        </Typography>
      </Flex>
    </Tile>
  );

  if (!open) {
    return tile;
  }

  // The chooser cannot live in the cell the tile occupies — a grid
  // column is far too narrow for a search box — so it opens over the
  // picker instead.
  return (
    <>
      {tile}
      <Modal.Root
        open
        onOpenChange={(next: boolean) =>
          !next && !busy ? setOpen(false) : null
        }
      >
        <Modal.Content>
          <Modal.Header>
            <Modal.Title>{TILE_LABEL}</Modal.Title>
          </Modal.Header>

          <Modal.Body>
            <div
              // Strapi's edit form is the DOM ancestor here: Enter in the
              // search box would otherwise submit it, saving the page.
              onKeyDown={(event: React.KeyboardEvent) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                }
              }}
            >
      <Field.Root name="cms-saved-component" error={problem ?? undefined}>
        <Field.Label>Saved component</Field.Label>
        <Flex gap={2} alignItems="flex-start">
          <div style={{ flex: 1, minWidth: 0 }}>
            <Combobox
              autocomplete={{ type: "list", filter: "contains" }}
              placeholder={
                saved === null
                  ? "Loading…"
                  : fitting.length
                    ? "Search saved components"
                    : "No saved components fit this page yet"
              }
              disabled={saved === null || fitting.length === 0 || busy}
              value={chosen}
              onChange={(value: string) => setChosen(value || undefined)}
              onClear={() => setChosen(undefined)}
              noOptionsMessage={() => "No saved component by that name"}
            >
              {fitting.map((entry) => (
                <ComboboxOption
                  key={entry.documentId}
                  value={entry.documentId}
                  textValue={entry.name}
                >
                  {entry.name}
                  <Typography textColor="neutral600">
                    {" · "}
                    {displayNameOf(components, entry.component)}
                  </Typography>
                </ComboboxOption>
              ))}
            </Combobox>
          </div>
          <Button
            type="button"
            size="L"
            loading={busy}
            disabled={!chosen}
            onClick={() => void insert()}
          >
            Insert
          </Button>
          <Button
            type="button"
            size="L"
            variant="tertiary"
            disabled={busy}
            onClick={() => {
              setOpen(false);
              setChosen(undefined);
              setProblem(null);
            }}
          >
            Cancel
          </Button>
        </Flex>
        <Field.Error />
      </Field.Root>
            </div>
          </Modal.Body>
        </Modal.Content>
      </Modal.Root>
    </>
  );
};

export const SavedComponents = () => {
  const context = useContentManagerContext() as unknown as Context;
  const { toggleNotification } = useNotification();

  const zone = dynamicZoneOf(context);
  const components = context?.components ?? {};
  const form = context?.form;

  const enabled =
    MODELS.has(context?.model ?? "") &&
    Boolean(zone) &&
    Boolean(form?.addFieldRow) &&
    !form?.disabled;

  // Read when the menu item is clicked, which is long after this render.
  const latest = React.useRef({ zone, values: form?.values });
  latest.current = { zone, values: form?.values };

  const [saving, setSaving] = React.useState<{
    uid: string;
    section: Row;
  } | null>(null);

  useSaveMenuItem(
    enabled,
    React.useCallback((index: number) => {
      const { zone: current, values } = latest.current;
      const section = current
        ? ((values?.[current.name] as Row[] | undefined) ?? [])[index]
        : undefined;

      if (!section?.__component) {
        return;
      }

      // Taken now: the dialog saves the section as it was when chosen.
      setSaving({ uid: String(section.__component), section });
    }, [])
  );

  // A cell in Strapi's "Pick one component" grid, for as long as the
  // panel is open. It used to be a button above the grid, which read
  // as a control over the picker rather than as one of the things
  // being picked; saved components are sections like any other, so the
  // entry for them belongs among the sections. Appended last, so it
  // follows the patterns rather than displacing them.
  const pickerHost = usePickerSlot(
    enabled,
    "savedComponents",
    React.useCallback((panel: HTMLElement, slot: HTMLElement) => {
      const grid = tileGrids(panel)[0];

      if (!grid) {
        return false;
      }

      grid.append(slot);

      return true;
    }, [])
  );

  const insert = (uid: string, data: Row, name: string) => {
    if (!zone || !form?.addFieldRow) {
      return;
    }

    form.addFieldRow(zone.name, {
      ...forForm(components, uid, data),
      __component: uid,
    });

    toggleNotification({
      type: "success",
      message: `Added "${name}" to the end of the page. Save to keep it.`,
    });

    // Strapi's own toggle, which reads "Close" while the panel is open.
    closePicker();
  };

  return (
    <>
      {saving && enabled ? (
        <SaveDialog
          uid={saving.uid}
          section={saving.section}
          components={components}
          onClose={() => setSaving(null)}
        />
      ) : null}

      {pickerHost && zone
        ? ReactDOM.createPortal(
            <SavedComponentPicker
              allowed={zone.allowed}
              components={components}
              onInsert={insert}
            />,
            pickerHost
          )
        : null}
    </>
  );
};

export default SavedComponents;
