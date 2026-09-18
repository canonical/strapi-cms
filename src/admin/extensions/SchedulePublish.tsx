import * as React from "react";
import * as ReactDOM from "react-dom";
import { unstable_useContentManagerContext as useContentManagerContext } from "@strapi/strapi/admin";

/**
 * "Publish at" in the Entry card, on its own line below Save.
 *
 * Scheduling is a publishing decision, so it belongs where publishing
 * is decided rather than among the page's settings. The field is hidden
 * from the form itself (see the schema) so there is only one of it.
 *
 * Setting a time is an edit like any other: it is written to the form,
 * and Save is what stores it. src/publishing then does the rest.
 *
 * Mounted through the edit view header like the preview dock, then
 * portalled into the card — the Entry card has no injection zone of its
 * own, and a side panel would be another card rather than a line in
 * this one.
 */

const STYLE_ID = "cms-schedule-styles";
const CLASS = "cms-schedule";

const STYLES = `
  .${CLASS} {
    display: flex;
    flex-direction: column;
    gap: 4px;
    /* Its own line under the buttons, whether the card stacks them in
       a column or lays them out in a wrapping row. */
    width: 100%;
    flex: 0 0 100%;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid rgba(128, 128, 128, 0.3);
  }

  .${CLASS}__label {
    font-size: 1.2rem;
    font-weight: 600;
  }

  .${CLASS}__row {
    display: flex;
    gap: 4px;
  }

  .${CLASS} input {
    flex: 1 1 auto;
    min-width: 0;
    padding: 6px 8px;
    border: 1px solid currentColor;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 1.2rem;
  }

  .${CLASS}__clear {
    padding: 0 8px;
    border: 1px solid currentColor;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    cursor: pointer;
    font-size: 1.2rem;
  }

  .${CLASS}__hint {
    font-size: 1.1rem;
    line-height: 1.4;
    opacity: 0.75;
  }
`;

/**
 * The Entry card's vertical stack.
 *
 * Found as the nearest ancestor holding *both* Publish and Save. Save's
 * own parent is the row it shares with other controls, so portalling
 * there puts the field beside the button and squashes it; the element
 * containing both buttons is the column they are stacked in, and a
 * child appended to that lands on its own line underneath.
 */
const useEntryCardSlot = () => {
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    const find = () => {
      const buttons = Array.from(document.querySelectorAll("button"));
      const named = (name: string) =>
        buttons.find((button) => (button.textContent ?? "").trim() === name);

      const save = named("Save");
      const publish = named("Publish") ?? named("Unpublish");

      if (!save || !publish) {
        setSlot(null);
        return;
      }

      let node: HTMLElement | null = save.parentElement;

      while (node && !node.contains(publish)) {
        node = node.parentElement;
      }

      // Same node on every call, so this is a no-op re-render once found.
      setSlot(node);
    };

    find();

    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

  return slot;
};

/** An ISO instant as `datetime-local` wants it: local time, to the minute. */
const toInput = (value: unknown) => {
  if (typeof value !== "string" || !value) {
    return "";
  }

  const when = new Date(value);

  if (Number.isNaN(when.getTime())) {
    return "";
  }

  const pad = (part: number) => String(part).padStart(2, "0");

  return (
    `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}` +
    `T${pad(when.getHours())}:${pad(when.getMinutes())}`
  );
};

const describe = (value: unknown) => {
  if (typeof value !== "string" || !value) {
    return "Publishes when you press Publish.";
  }

  const when = new Date(value);

  if (Number.isNaN(when.getTime())) {
    return "";
  }

  if (when.getTime() <= Date.now()) {
    return "Due — publishing within a minute.";
  }

  return `Publishes on ${when.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })}, without you.`;
};

const SchedulePublishField = () => {
  const context = useContentManagerContext() as unknown as {
    model?: string;
    form?: {
      values?: Record<string, unknown>;
      onChange?: (path: string, value: unknown) => void;
    };
  };

  const slot = useEntryCardSlot();

  React.useEffect(() => {
    const styles = document.createElement("style");
    styles.id = STYLE_ID;
    styles.textContent = STYLES;
    document.head.appendChild(styles);

    return () => styles.remove();
  }, []);

  if (context?.model !== "api::page.page" || !slot) {
    return null;
  }

  const value = context?.form?.values?.publish_at;
  const onChange = context?.form?.onChange;

  const set = (next: string | null) => onChange?.("publish_at", next);

  return ReactDOM.createPortal(
    <div className={CLASS}>
      <label className={`${CLASS}__label`} htmlFor="cms-publish-at">
        Publish at
      </label>

      <div className={`${CLASS}__row`}>
        <input
          id="cms-publish-at"
          type="datetime-local"
          value={toInput(value)}
          onChange={(event) => {
            const entered = event.target.value;

            // The field holds an instant; the input speaks local time.
            set(entered ? new Date(entered).toISOString() : null);
          }}
        />

        {value ? (
          <button
            className={`${CLASS}__clear`}
            type="button"
            onClick={() => set(null)}
            aria-label="Clear the publish time"
            title="Clear the publish time"
          >
            ✕
          </button>
        ) : null}
      </div>

      <span className={`${CLASS}__hint`}>{describe(value)}</span>
    </div>,
    slot
  );
};

export const SchedulePublish = SchedulePublishField;
