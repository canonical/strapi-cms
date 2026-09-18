import * as React from "react";
import * as ReactDOM from "react-dom";

/**
 * Editing one section without leaving the review screen.
 *
 * A reviewer looking at what changed usually wants to fix a word, not
 * to go and find the section in a form of thirty. So the change list
 * opens this: the fields of that one section, and nothing else.
 *
 * It writes into the real edit form rather than saving on its own, so
 * what happens next is the ordinary thing — the change is unsaved until
 * Save is pressed, and Save is Strapi's own, with its validation, its
 * transforms and its version entry. Reimplementing that here would be a
 * second way to write a page, and the two would drift.
 *
 * Fields made of other components are shown but not editable. They are
 * lists within lists, and an editor for them is the dynamic-zone form
 * that already exists one tab away.
 */

const CLASS = "cms-section-editor";

/** Attribute types this can render an input for. */
const SIMPLE: Record<string, "text" | "long" | "choice" | "yesno" | "number" | "json"> = {
  string: "text",
  email: "text",
  uid: "text",
  text: "long",
  richtext: "long",
  enumeration: "choice",
  boolean: "yesno",
  integer: "number",
  biginteger: "number",
  float: "number",
  decimal: "number",
  json: "json",
};

export const STYLES = `
  .${CLASS}__scrim {
    align-items: center;
    background: rgba(0, 0, 0, 0.55);
    display: flex;
    inset: 0;
    justify-content: center;
    padding: 2.4rem;
    position: fixed;
    z-index: 100;
  }

  .${CLASS} {
    background: var(--cms-editor-surface, #212121);
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    color: inherit;
    display: flex;
    flex-direction: column;
    max-height: 100%;
    width: min(64rem, 100%);
  }

  .${CLASS}__head,
  .${CLASS}__foot {
    align-items: center;
    display: flex;
    gap: 0.8rem;
    justify-content: space-between;
    padding: 1.6rem;
  }

  .${CLASS}__head {
    border-bottom: 1px solid var(--cms-review-border);
  }

  .${CLASS}__foot {
    border-top: 1px solid var(--cms-review-border);
    justify-content: flex-end;
  }

  .${CLASS}__head h2 {
    font-size: 1.6rem;
    margin: 0;
  }

  .${CLASS}__body {
    display: flex;
    flex-direction: column;
    gap: 1.6rem;
    overflow-y: auto;
    padding: 1.6rem;
  }

  .${CLASS}__field {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .${CLASS}__field label {
    font-size: 1.2rem;
    font-weight: 600;
  }

  .${CLASS} input,
  .${CLASS} select,
  .${CLASS} textarea {
    background: transparent;
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    color: inherit;
    font: inherit;
    font-size: 1.3rem;
    padding: 0.8rem;
    width: 100%;
  }

  .${CLASS} textarea {
    font-family: ui-monospace, monospace;
    resize: vertical;
  }

  .${CLASS} button {
    background: transparent;
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    color: inherit;
    cursor: pointer;
    font-size: 1.2rem;
    padding: 0.8rem 1.6rem;
  }

  .${CLASS} button:disabled {
    cursor: default;
    opacity: 0.6;
  }

  .${CLASS}__save {
    background: var(--cms-review-accent);
    border-color: var(--cms-review-accent);
    color: #fff;
  }

  .${CLASS}__note,
  .${CLASS}__problem {
    font-size: 1.2rem;
    line-height: 1.5;
  }

  .${CLASS}__note {
    opacity: 0.7;
  }

  .${CLASS}__problem {
    color: #c7162b;
  }
`;

/**
 * Attributes that identify the row rather than describe the content.
 * Strapi's component schemas carry them, and letting a reviewer type
 * over an id would point the section at a different row or none.
 */
const BOOKKEEPING = new Set(["id", "documentId", "__component", "locale"]);

type Attribute = {
  type?: string;
  enum?: string[];
  required?: boolean;
};

export type ComponentSchema = { attributes?: Record<string, Attribute> };

/** How a value is shown in an input, and read back out of one. */
const toInput = (kind: string, value: unknown) => {
  if (kind === "json") {
    return value === undefined || value === null
      ? ""
      : JSON.stringify(value, null, 2);
  }

  if (kind === "yesno") {
    return value ? "true" : "false";
  }

  return value === undefined || value === null ? "" : String(value);
};

const fromInput = (kind: string, raw: string): unknown => {
  if (kind === "yesno") {
    return raw === "true";
  }

  if (kind === "number") {
    return raw === "" ? null : Number(raw);
  }

  if (kind === "json") {
    // Parsed by the caller, which can report where it went wrong.
    return raw;
  }

  return raw;
};

export const SectionEditor = ({
  position,
  label,
  section,
  schema,
  onApply,
  onClose,
  saving,
}: {
  position: number;
  label: string;
  section: Record<string, unknown>;
  schema: ComponentSchema | undefined;
  /** Called with the fields that changed, keyed by attribute name. */
  onApply: (changes: Record<string, unknown>, andSave: boolean) => void;
  onClose: () => void;
  /** True between pressing save and the write coming back. */
  saving: boolean;
}) => {
  const attributes = schema?.attributes ?? {};

  const fields = Object.entries(attributes).filter(
    ([name]) => !BOOKKEEPING.has(name)
  );

  const editable = fields.filter(
    ([, attribute]) => attribute.type && SIMPLE[attribute.type]
  );

  const elsewhere = fields
    .filter(([, attribute]) => !attribute.type || !SIMPLE[attribute.type])
    .map(([name]) => name);

  const [draft, setDraft] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(
      editable.map(([name, attribute]) => [
        name,
        toInput(SIMPLE[attribute.type as string], section[name]),
      ])
    )
  );

  const [problem, setProblem] = React.useState<string | null>(null);
  const first = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    first.current?.focus();

    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };

    window.addEventListener("keydown", key);

    return () => window.removeEventListener("keydown", key);
  }, [onClose, saving]);

  const apply = (andSave: boolean) => {
    const changes: Record<string, unknown> = {};

    for (const [name, attribute] of editable) {
      const kind = SIMPLE[attribute.type as string];
      const raw = draft[name] ?? "";

      if (raw === toInput(kind, section[name])) {
        continue;
      }

      if (kind === "json") {
        try {
          changes[name] = raw.trim() === "" ? null : JSON.parse(raw);
        } catch {
          setProblem(`${name} is not valid JSON.`);
          return;
        }

        continue;
      }

      changes[name] = fromInput(kind, raw);
    }

    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }

    onApply(changes, andSave);
  };

  return ReactDOM.createPortal(
    <div
      className={`${CLASS}__scrim`}
      onMouseDown={(event) =>
        event.target === event.currentTarget && !saving ? onClose() : null
      }
    >
      <div
        className={CLASS}
        role="dialog"
        aria-modal="true"
        aria-label={`Edit ${label}`}
      >
        <div className={`${CLASS}__head`}>
          <h2>{label}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <div className={`${CLASS}__body`}>
          {editable.length === 0 ? (
            <p className={`${CLASS}__note`}>
              Nothing in this section can be edited here. Open the Draft tab
              to change it.
            </p>
          ) : null}

          {editable.map(([name, attribute], index) => {
            const kind = SIMPLE[attribute.type as string];
            const id = `${CLASS}-${position}-${name}`;
            const value = draft[name] ?? "";
            const set = (next: string) =>
              setDraft((current) => ({ ...current, [name]: next }));

            return (
              <div key={name} className={`${CLASS}__field`}>
                <label htmlFor={id}>
                  {name}
                  {attribute.required ? " *" : ""}
                </label>

                {kind === "choice" ? (
                  <select
                    id={id}
                    ref={index === 0 ? (first as never) : undefined}
                    value={value}
                    onChange={(event) => set(event.target.value)}
                  >
                    {(attribute.enum ?? []).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : kind === "yesno" ? (
                  <select
                    id={id}
                    ref={index === 0 ? (first as never) : undefined}
                    value={value}
                    onChange={(event) => set(event.target.value)}
                  >
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </select>
                ) : kind === "long" || kind === "json" ? (
                  <textarea
                    id={id}
                    ref={index === 0 ? (first as never) : undefined}
                    rows={kind === "json" ? 8 : 5}
                    value={value}
                    onChange={(event) => set(event.target.value)}
                  />
                ) : (
                  <input
                    id={id}
                    ref={index === 0 ? (first as never) : undefined}
                    type={kind === "number" ? "number" : "text"}
                    value={value}
                    onChange={(event) => set(event.target.value)}
                  />
                )}
              </div>
            );
          })}

          {elsewhere.length ? (
            <p className={`${CLASS}__note`}>
              {elsewhere.join(", ")}{" "}
              {elsewhere.length === 1 ? "is" : "are"} made of other
              components. Edit {elsewhere.length === 1 ? "it" : "them"} in the
              Draft tab.
            </p>
          ) : null}

          {problem ? <p className={`${CLASS}__problem`}>{problem}</p> : null}
        </div>

        <div className={`${CLASS}__foot`}>
          <button type="button" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button type="button" disabled={saving} onClick={() => apply(false)}>
            Apply
          </button>
          <button
            type="button"
            className={`${CLASS}__save`}
            disabled={saving}
            onClick={() => apply(true)}
          >
            {saving ? "Saving…" : "Apply and save"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SectionEditor;
