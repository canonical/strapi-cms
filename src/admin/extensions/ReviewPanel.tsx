import * as React from "react";
import * as ReactDOM from "react-dom";
import { useFetchClient } from "@strapi/strapi/admin";
import { unstable_useContentManagerContext as useContentManagerContext } from "@strapi/strapi/admin";

import {
  SectionEditor,
  STYLES as EDITOR_STYLES,
  type ComponentSchema,
} from "./SectionEditor";
import { DOCUMENT_SAVED_EVENT } from "./documentEvents";
import {
  Panel,
  Person,
  Reviewer,
  setReviewOpen,
  type Change,
  type Comment,
  useReviewState,
} from "./reviewState";
import {
  HIGHLIGHT_MESSAGE,
  HOVER_SCROLL_DELAY,
  previewFrame,
} from "./previewFrame";

/**
 * "Pending approval" — a third tab, between Draft and Published.
 *
 * It is not a Strapi status. The document service knows only draft and
 * published, so the tab is added to the tablist from here and the state
 * behind it is `review_status` on the page itself (see src/review).
 *
 * Choosing it swaps the form for the review screen: the comments on the
 * left, the page on the right. Hovering a comment outlines the section
 * it is about, by way of the postMessage channel the preview already
 * uses — a query parameter would reload the frame on every hover.
 *
 * A comment is anchored by section index, with the section's name kept
 * beside it. The index survives an edit but not a reorder, so the name
 * is what keeps an older comment readable afterwards.
 */

const CLASS = "cms-review";
const TAB_LABEL = "Pending approval";
const REVIEW_MODE_MESSAGE = "cmsReviewMode";
const SECTION_PICKED_MESSAGE = "cmsSectionPicked";
const CHANGED_MESSAGE = "cmsChanged";

const PAGE_UID = "api::page.page";

// The review screen has no preview of its own: two renderings of one
// draft side by side is worse than either alone, and the docked one is
// already the better of the two — it has the viewport sizes, a refresh,
// and it follows edits that have not been saved. So it borrows the live
// preview's frame, through `previewFrame` above.

const STYLES = `
  /* Nothing here scrolls inside itself. The comments are a list that
     grows, and a list that grows belongs to the page: boxes with their
     own scrollbars meant three scrollbars on one screen and a comment
     list four lines tall. */
  .${CLASS} {
    display: flex;
    flex-direction: column;
    gap: 1.6rem;
  }

  .${CLASS}__side {
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
  }

  /* The comment form, as wide as the cards above it. */
  .${CLASS}__compose {
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    padding: 1.6rem;
  }

  .${CLASS}__composeRow {
    align-items: flex-start;
    display: flex;
    gap: 0.8rem;
  }

  .${CLASS}__composeRow select {
    flex: 0 1 28rem;
  }

  .${CLASS}__composeRow textarea {
    flex: 1 1 auto;
  }

  .${CLASS}__composeRow button {
    flex: 0 0 auto;
    white-space: nowrap;
  }

  .${CLASS}__list {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }

  .${CLASS}__comment {
    padding: 1rem 1.2rem;
    border: 1px solid var(--cms-review-border);
    border-left: 3px solid var(--cms-review-accent);
    border-radius: 4px;
    font-size: 1.2rem;
    line-height: 1.5;
  }

  .${CLASS}__comment[data-resolved="true"] {
    border-left-color: var(--cms-review-border);
    opacity: 0.55;
  }

  .${CLASS}__where {
    display: block;
    font-weight: 600;
  }

  .${CLASS}__who {
    display: block;
    margin-top: 0.4rem;
    font-size: 1.1rem;
    opacity: 0.7;
  }

  .${CLASS}__changes {
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    padding: 1rem 1.2rem;
  }

  .${CLASS}__changes h3 {
    font-size: 1.2rem;
    margin: 0 0 0.6rem;
  }

  .${CLASS}__change {
    align-items: baseline;
    display: flex;
    font-size: 1.2rem;
    gap: 0.8rem;
    line-height: 1.6;
  }

  /* The name of the section is the link to it. */
  .${CLASS}__goto {
    background: none;
    border: 0;
    color: inherit;
    cursor: pointer;
    flex: 1 1 auto;
    font: inherit;
    padding: 0;
    text-align: left;
  }

  .${CLASS}__goto:hover {
    text-decoration: underline;
  }

  .${CLASS}__fix {
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    flex: 0 0 auto;
    font-size: 1.1rem;
    padding: 0.2rem 0.8rem;
  }

  .${CLASS}__fix:hover {
    border-color: currentColor;
  }

  .${CLASS}__kind {
    flex: 0 0 5.5rem;
    font-weight: 600;
  }

  .${CLASS}__change[data-kind="added"] .${CLASS}__kind {
    color: #0e8420;
  }

  .${CLASS}__change[data-kind="removed"] .${CLASS}__kind {
    color: #c7162b;
  }

  .${CLASS}__change[data-kind="changed"] .${CLASS}__kind {
    color: var(--cms-review-accent);
  }

  .${CLASS}__hint {
    font-size: 1.1rem;
    opacity: 0.7;
  }

  .${CLASS}__panel {
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    margin-bottom: 1.6rem;
    padding: 1.2rem;
  }

  .${CLASS}__panelHead {
    align-items: baseline;
    display: flex;
    gap: 0.8rem;
    justify-content: space-between;
    margin-bottom: 0.8rem;
  }

  .${CLASS}__panelHead h3 {
    font-size: 1.3rem;
    margin: 0;
  }

  .${CLASS}__tally {
    font-size: 1.2rem;
    opacity: 0.7;
  }

  .${CLASS}__reviewer {
    align-items: baseline;
    border-top: 1px solid var(--cms-review-border);
    display: flex;
    gap: 0.8rem;
    justify-content: space-between;
    padding: 0.6rem 0;
  }

  .${CLASS}__reviewerName {
    font-size: 1.2rem;
  }

  .${CLASS}__reviewerEmail {
    display: block;
    font-size: 1.1rem;
    opacity: 0.6;
  }

  .${CLASS}__verdict {
    flex: 0 0 auto;
    font-size: 1.1rem;
  }

  .${CLASS}__verdict[data-decision="approved"] {
    color: #0e8420;
  }

  .${CLASS}__verdict[data-decision="rejected"] {
    color: #c7162b;
  }

  .${CLASS}__verdict[data-decision="stale"] {
    color: #f99b11;
  }

  .${CLASS}__search {
    margin-top: 0.8rem;
    position: relative;
  }

  .${CLASS}__results {
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    list-style: none;
    margin: 0.4rem 0 0;
    max-height: 18rem;
    overflow-y: auto;
    padding: 0;
  }

  .${CLASS} .${CLASS}__results button {
    background: transparent;
    border: 0;
    border-radius: 0;
    color: inherit;
    cursor: pointer;
    display: block;
    font-size: 1.2rem;
    padding: 0.6rem 0.8rem;
    text-align: left;
    width: 100%;
  }

  .${CLASS} .${CLASS}__results button:hover {
    background: rgba(128, 128, 128, 0.15);
  }

  .${CLASS} .${CLASS}__remove {
    background: transparent;
    border: 0;
    color: inherit;
    cursor: pointer;
    font-size: 1.1rem;
    opacity: 0.6;
    padding: 0;
  }

  .${CLASS} .${CLASS}__remove:hover {
    opacity: 1;
  }

  .${CLASS}__empty {
    font-size: 1.2rem;
    opacity: 0.7;
  }

  .${CLASS} input,
  .${CLASS} select,
  .${CLASS} textarea {
    width: 100%;
    padding: 0.8rem;
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 1.2rem;
    resize: vertical;
  }

  /*
   * Chrome paints its own control over a search field — the rounded
   * inset box and the clear cross — and leaves the background white
   * whatever the rule above says. This is what makes it take the
   * styling.
   */
  .${CLASS} input[type="search"] {
    -webkit-appearance: none;
    appearance: none;
    box-sizing: border-box;
  }

  .${CLASS} input::placeholder {
    color: inherit;
    opacity: 0.5;
  }

  .${CLASS} input:focus-visible,
  .${CLASS} select:focus-visible,
  .${CLASS} textarea:focus-visible {
    outline: 2px solid var(--cms-review-accent);
    outline-offset: 1px;
  }

  .${CLASS} button {
    padding: 0.8rem 1.2rem;
    border: 1px solid var(--cms-review-border);
    border-radius: 4px;
    background: transparent;
    color: inherit;
    cursor: pointer;
    font-size: 1.2rem;
  }

  .${CLASS} button:hover:not(:disabled) {
    border-color: currentColor;
  }

  .${CLASS} button:disabled {
    cursor: default;
    opacity: 0.5;
  }

  .${CLASS}__problem {
    color: #c7162b;
    font-size: 1.2rem;
  }

  .${CLASS}__link {
    border: 0;
    padding: 0;
    font: inherit;
    text-decoration: underline;
  }
`;

/** What each state means, said in the editor's terms. */
const WORDING: Record<string, string> = {
  unreviewed: "Waiting for a reviewer.",
  approved: "Approved. This page can be published.",
  stale:
    "Approved earlier, but the page has changed since. It needs approving " +
    "again before it can be published.",
  rejected: "Sent back. Address the comments, then ask for another look.",
};

/** Name the sections the way the form lists them, for anchoring. */
const sectionsOf = (values: Record<string, unknown> | undefined) => {
  const sections = (values?.sections ?? []) as Record<string, unknown>[];

  return sections.map((section, index) => {
    const kind = String(section.__component ?? "").split(".").pop() ?? "section";
    const title = section.title ?? section.title_text ?? "";

    return { index, label: `${index + 1}. ${kind}${title ? ` — ${title}` : ""}` };
  });
};

/**
 * Who has been asked, and a search to ask somebody else.
 *
 * Shown to whoever can edit the page — the owner, in the ticket's
 * words. Reviewers see the same list read-only, because knowing who
 * else is still owed is most of what you want to know when you are one
 * of them.
 *
 * The search covers every active admin account rather than the bubble's
 * reviewers: being named is what grants the right to approve this page,
 * so limiting it to people who already hold a role would defeat the
 * point of a panel.
 */
const Reviewers = ({
  panel,
  canRequest,
  busy,
  findPeople,
  requestReviews,
}: {
  panel: Panel | null;
  canRequest: boolean;
  busy: boolean;
  findPeople: (query: string) => Promise<Person[]>;
  requestReviews: (userIds: number[]) => Promise<unknown>;
}) => {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<Person[]>([]);

  const requested = panel?.reviewers ?? [];
  const ids = requested.map((row) => row.reviewer_id);

  React.useEffect(() => {
    if (!canRequest || query.trim().length < 2) {
      setResults([]);
      return;
    }

    // Typing is faster than the round trip; only the last one matters.
    let live = true;
    const timer = window.setTimeout(async () => {
      const found = await findPeople(query.trim());

      if (live) {
        setResults(found.filter((person) => !ids.includes(person.id)));
      }
    }, 200);

    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [query, canRequest, findPeople, ids.join(",")]);

  const ask = async (person: Person) => {
    setQuery("");
    setResults([]);
    await requestReviews([...ids, person.id]);
  };

  const drop = async (id: number) => {
    const left = ids.filter((each) => each !== id);

    // The endpoint refuses an empty panel, and it is right to: a page
    // with nobody asked is a page nobody is waiting on.
    if (left.length === 0) {
      return;
    }

    await requestReviews(left);
  };

  /** What a reviewer's row says on the right. */
  const verdict = (row: Reviewer) => {
    if (row.decision === "approved") {
      // The row's own answer, not the panel's. Reading it off
      // `panel.stale` said "approved" for an owner who had approved an
      // older version, because that count leaves owners out.
      return row.current === false
        ? { label: "approved earlier", kind: "stale" }
        : { label: "approved", kind: "approved" };
    }

    return row.decision === "rejected"
      ? { label: "sent back", kind: "rejected" }
      : { label: "waiting", kind: "pending" };
  };

  return (
    <div className={`${CLASS}__panel`}>
      <div className={`${CLASS}__panelHead`}>
        <h3>Reviewers</h3>
        {requested.length ? (
          <span className={`${CLASS}__tally`}>
            {panel?.totalApproved ?? 0} of{" "}
            {panel?.total ?? requested.length} approved
          </span>
        ) : null}
      </div>

      {requested.length ? (
        requested.map((row) => {
          const said = verdict(row);

          return (
            <div key={row.id} className={`${CLASS}__reviewer`}>
              <span className={`${CLASS}__reviewerName`}>
                {row.reviewer_name}
                <span className={`${CLASS}__reviewerEmail`}>
                  {row.reviewer_email}
                </span>
              </span>

              <span
                className={`${CLASS}__verdict`}
                data-decision={said.kind}
              >
                {said.label}
                {canRequest && requested.length > 1 ? (
                  <>
                    {" "}
                    <button
                      type="button"
                      className={`${CLASS}__remove`}
                      disabled={busy}
                      title={`Stop asking ${row.reviewer_name}`}
                      onClick={() => void drop(row.reviewer_id)}
                    >
                      ×
                    </button>
                  </>
                ) : null}
              </span>
            </div>
          );
        })
      ) : (
        <p className={`${CLASS}__empty`}>
          {canRequest
            ? "Nobody has been asked yet. Search for a name or an email " +
              "below; the page can be published once everyone you ask has " +
              "approved it."
            : "Nobody has been asked to review this page yet."}
        </p>
      )}

      {canRequest ? (
        <div className={`${CLASS}__search`}>
          <input
            type="search"
            value={query}
            disabled={busy}
            placeholder="Add a reviewer by name or email"
            aria-label="Add a reviewer by name or email"
            onChange={(event) => setQuery(event.target.value)}
          />

          {results.length ? (
            <ul className={`${CLASS}__results`}>
              {results.map((person) => (
                <li key={person.id}>
                  <button type="button" onClick={() => void ask(person)}>
                    {person.name}
                    <span className={`${CLASS}__reviewerEmail`}>
                      {person.email}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

const ReviewScreen = ({
  documentId,
  values,
  components,
  onChange,
  onSave,
  canEdit,
}: {
  documentId: string;
  values: Record<string, unknown> | undefined;
  components: Record<string, ComponentSchema>;
  onChange: ((path: string, value: unknown) => void) | undefined;
  onSave: () => void;
  canEdit: boolean;
}) => {
  const {
    state,
    review,
    comments,
    changes,
    against,
    canReview,
    canRequest,
    panel,
    busy,
    problem,
    addComment,
    findPeople,
    requestReviews,
    setResolved,
  } = useReviewState(documentId);

  const [section, setSection] = React.useState("");
  const [body, setBody] = React.useState("");
  // The section a reviewer clicked on, kept outlined after the pointer
  // has moved away, so the page does not jump back while they read it.
  const [pinned, setPinned] = React.useState<number | null>(null);
  const [editing, setEditing] = React.useState<number | null>(null);
  const [savingEdit, setSavingEdit] = React.useState(false);
  // Whether the docked preview is open. Picking a section and outlining
  // one both go through it, so when it is closed they quietly do
  // nothing — and the screen should say so rather than look broken.
  const [hasPreview, setHasPreview] = React.useState(() =>
    Boolean(previewFrame())
  );

  const draft = React.useRef<HTMLTextAreaElement>(null);

  const sections = React.useMemo(() => sectionsOf(values), [values]);


  const tell = React.useCallback((message: Record<string, unknown>) => {
    // Looked up each time rather than held: the dock reloads its frame
    // whenever the draft changes, so a reference kept here would go
    // stale on the first edit.
    previewFrame()?.contentWindow?.postMessage(message, "*");
  }, []);

  const changedPositions = React.useMemo(
    () =>
      changes
        .filter((change) => change.position !== null)
        .map((change) => change.position),
    [changes]
  );

  // Mark the changed sections in the page itself, so a reviewer can see
  // what to look at without reading the list first.
  React.useEffect(() => {
    tell({ type: CHANGED_MESSAGE, positions: changedPositions });
  }, [tell, changedPositions]);

  React.useEffect(() => {
    const look = () => setHasPreview(Boolean(previewFrame()));

    look();

    const observer = new MutationObserver(look);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

  /**
   * Ask the framed page to outline a section, or to clear the outline.
   * Scrolling is asked for separately: hovering a list should not move
   * the page under the reader's eyes.
   */
  const highlight = (index: number | null, scroll = false) =>
    tell({ type: HIGHLIGHT_MESSAGE, index, scroll });

  /**
   * Hovering a row outlines its section and brings it into view.
   *
   * The outline is immediate and the scroll is not. Sweeping a pointer
   * down a list of changes crosses every row on the way to the one you
   * want, and scrolling on each would throw the page around; waiting a
   * moment means only the row you settle on moves it.
   */
  const hoverTimer = React.useRef<number>();

  const hover = (index: number | null) => {
    highlight(index);

    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(
      () => highlight(index, true),
      HOVER_SCROLL_DELAY
    );
  };

  /** Leaving a row goes back to whatever was pinned, not to nothing. */
  const unhighlight = () => {
    window.clearTimeout(hoverTimer.current);
    highlight(pinned);
  };

  React.useEffect(
    () => () => window.clearTimeout(hoverTimer.current),
    []
  );

  /** Clicking a change takes you to it and leaves it outlined. */
  const goToChange = (at: number | null) => {
    setPinned(at);
    highlight(at, true);
  };

  /** Fix opens the section to edit, and leaves it outlined behind. */
  const fixChange = (at: number) => {
    setPinned(at);
    highlight(at);
    setEditing(at);
  };

  /**
   * Write the edited fields into the real form, so they become ordinary
   * unsaved changes, then optionally hand over to Strapi's own Save.
   *
   * When it saves, the dialog stays up saying so until the write comes
   * back. Setting a field re-renders the whole edit form — thirty-odd
   * components, hidden but still mounted — which takes about a second
   * on a long page, and a dialog that sat there silently through it
   * looked stuck.
   */
  const applyEdits = (
    at: number,
    changes: Record<string, unknown>,
    andSave: boolean
  ) => {
    for (const [field, value] of Object.entries(changes)) {
      onChange?.(`sections.${at}.${field}`, value);
    }

    if (!andSave) {
      setEditing(null);
      return;
    }

    setSavingEdit(true);
    onSave();
  };

  // The save coming back is what closes the dialog.
  React.useEffect(() => {
    if (!savingEdit) {
      return undefined;
    }

    const done = () => {
      setSavingEdit(false);
      setEditing(null);
    };

    window.addEventListener(DOCUMENT_SAVED_EVENT, done);

    // Nothing guarantees the save happens — the button may never
    // enable, or the write may fail with Strapi's own message. Give up
    // waiting rather than trapping the reviewer in the dialog.
    const giveUp = window.setTimeout(() => setSavingEdit(false), 10000);

    return () => {
      window.removeEventListener(DOCUMENT_SAVED_EVENT, done);
      window.clearTimeout(giveUp);
    };
  }, [savingEdit]);

  /**
   * Let the reviewer pick a section by clicking it in the page, which
   * is a truer way to say "this bit" than reading component names off a
   * list. The page only accepts clicks while it is told to, so an
   * ordinary preview still behaves like a web page.
   */
  React.useEffect(() => {
    if (!canReview) {
      return undefined;
    }

    const turnOn = () => tell({ type: REVIEW_MODE_MESSAGE, on: true });

    const heard = (event: MessageEvent) => {
      if (event.source !== previewFrame()?.contentWindow) {
        return;
      }

      // The page announces itself when it loads; that is the moment it
      // can be told to accept clicks and told what changed. Either may
      // have been sent while it was still loading.
      if (event.data?.type === "previewReady") {
        turnOn();
        tell({ type: CHANGED_MESSAGE, positions: changedPositions });
        return;
      }

      if (event.data?.type !== SECTION_PICKED_MESSAGE) {
        return;
      }

      const picked = Number(event.data.index);

      if (!Number.isInteger(picked) || picked < 0) {
        return;
      }

      setSection(String(picked));
      draft.current?.focus();
    };

    window.addEventListener("message", heard);
    turnOn();

    return () => {
      window.removeEventListener("message", heard);
      tell({ type: REVIEW_MODE_MESSAGE, on: false });
    };
  }, [canReview, tell, changedPositions]);

  const add = async () => {
    if (!body.trim()) {
      return;
    }

    const at = section === "" ? null : Number(section);

    await addComment(body, at, at === null ? "" : sections[at]?.label ?? "");
    setBody("");
  };

  const toggle = (comment: Comment) =>
    setResolved(comment.id, !comment.resolved);

  return (
    <div className={CLASS}>
      <Reviewers
        panel={panel}
        canRequest={canRequest}
        busy={busy}
        findPeople={findPeople}
        requestReviews={requestReviews}
      />

      {canReview ? (
        <div className={`${CLASS}__compose`}>
          <p className={`${CLASS}__hint`}>
            {hasPreview
              ? "Click a section in the preview to comment on it."
              : "Show the preview to pick a section by clicking it."}
          </p>

          {problem ? <p className={`${CLASS}__problem`}>{problem}</p> : null}

          <div className={`${CLASS}__composeRow`}>
            <select
              value={section}
              aria-label="Which part of the page"
              onChange={(event) => setSection(event.target.value)}
              onMouseEnter={() =>
                hover(section === "" ? null : Number(section))
              }
              onMouseLeave={unhighlight}
            >
              <option value="">The page as a whole</option>
              {sections.map((entry) => (
                <option key={entry.index} value={entry.index}>
                  {entry.label}
                </option>
              ))}
            </select>

            <textarea
              ref={draft}
              rows={2}
              value={body}
              placeholder="What needs changing?"
              onChange={(event) => setBody(event.target.value)}
            />

            <button type="button" disabled={busy} onClick={() => void add()}>
              Add comment
            </button>
          </div>
        </div>
      ) : (
        <p className={`${CLASS}__empty`}>
          You can read this review but not take part in it. Review
          permission for this bubble is granted in Settings → Users.
        </p>
      )}

      <div className={`${CLASS}__side`}>
        {changes.length ? (
          <div className={`${CLASS}__changes`}>
            <h3>
              {against === "published"
                ? `What changed since this page went live (${changes.length})`
                : `This page is not live yet (${changes.length} ${
                    changes.length === 1 ? "section" : "sections"
                  })`}
            </h3>

            {changes.map((change, index) => (
              <div
                key={`${change.kind}-${change.position}-${index}`}
                className={`${CLASS}__change`}
                data-kind={change.kind}
                data-position={change.position ?? undefined}
                onMouseEnter={() => hover(change.position)}
                onMouseLeave={unhighlight}
              >
                <span className={`${CLASS}__kind`}>{change.kind}</span>

                {change.position === null ? (
                  <span>{change.what}</span>
                ) : (
                  <button
                    type="button"
                    className={`${CLASS}__goto`}
                    title="Show this section in the preview"
                    onClick={() => goToChange(change.position)}
                  >
                    {change.what}
                  </button>
                )}

                {change.position !== null && canEdit ? (
                  <button
                    type="button"
                    className={`${CLASS}__fix`}
                    title="Edit this section"
                    onClick={() => fixChange(change.position as number)}
                  >
                    Fix
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className={`${CLASS}__changes`}>
            <h3>Nothing has changed since this page went live.</h3>
          </div>
        )}

        <div className={`${CLASS}__list`}>
          {comments.length === 0 ? (
            <p className={`${CLASS}__empty`}>
              No comments yet.
            </p>
          ) : null}

          {comments.map((comment) => (
            <div
              key={comment.id}
              className={`${CLASS}__comment`}
              data-resolved={String(Boolean(comment.resolved))}
              onMouseEnter={() => hover(comment.section_index)}
              onMouseLeave={unhighlight}
            >
              <span className={`${CLASS}__where`}>
                {comment.section_label || "The page as a whole"}
              </span>
              {comment.body}
              <span className={`${CLASS}__who`}>
                {comment.author || "Someone"}
                {canReview ? (
                  <>
                    {" · "}
                    <button
                      type="button"
                      className={`${CLASS}__link`}
                      disabled={busy}
                      onClick={() => void toggle(comment)}
                    >
                      {comment.resolved ? "reopen" : "resolve"}
                    </button>
                  </>
                ) : null}
              </span>
            </div>
          ))}
        </div>

      </div>

      {editing !== null ? (
        <SectionEditor
          position={editing}
          label={sections[editing]?.label ?? `Section ${editing + 1}`}
          section={
            ((values?.sections as Record<string, unknown>[]) ?? [])[editing] ??
            {}
          }
          schema={
            components[
              String(
                (
                  ((values?.sections as Record<string, unknown>[]) ?? [])[
                    editing
                  ] ?? {}
                ).__component ?? ""
              )
            ]
          }
          onApply={(changes, andSave) => applyEdits(editing, changes, andSave)}
          onClose={() => setEditing(null)}
          saving={savingEdit}
        />
      ) : null}

    </div>
  );
};

/**
 * Adds the tab, and swaps the edit form for the review screen while it
 * is the chosen one.
 *
 * Strapi's own tabs are a Radix tablist we have no handle on, so the
 * extra tab is a clone kept in step by hand: it takes the selected
 * styling when chosen, gives it back when a real tab is clicked, and
 * hides the form's panel meanwhile.
 */
export const ReviewTab = () => {
  const context = useContentManagerContext() as unknown as {
    model?: string;
    id?: string;
    components?: Record<string, ComponentSchema>;
    form?: {
      values?: Record<string, unknown>;
      disabled?: boolean;
      onChange?: (path: string, value: unknown) => void;
    };
  };

  const model = context?.model ?? "";
  const documentId = context?.id;

  const [active, setActive] = React.useState(false);
  const [host, setHost] = React.useState<HTMLElement | null>(null);

  const tab = React.useRef<HTMLElement | null>(null);

  // One stylesheet for the lifetime of the panel.
  React.useEffect(() => {
    const styles = document.createElement("style");

    styles.textContent = `:root {
      --cms-review-border: rgba(128, 128, 128, 0.35);
      --cms-review-accent: #e95420;
      --cms-editor-surface: #212121;
    }
    @media (prefers-color-scheme: light) {
      :root:not([data-theme="dark"]) {
        --cms-editor-surface: #fff;
      }
    }
    :root[data-theme="light"] {
      --cms-editor-surface: #fff;
    }
    ${STYLES}
    ${EDITOR_STYLES}`;

    document.head.appendChild(styles);

    return () => styles.remove();
  }, []);

  // A different document is a different review.
  React.useEffect(() => setActive(false), [documentId]);

  // Which card the sidebar shows follows this: the decision takes the
  // version history's place while the review tab is the one on show.
  React.useEffect(() => {
    setReviewOpen(active && model === PAGE_UID);

    return () => setReviewOpen(false);
  }, [active, model]);

  /**
   * Press Strapi's own Save.
   *
   * The button runs transforms of its own on the way to the API, so
   * calling the endpoint from here would be a second way to write a
   * page and the two would drift. Pressing the button is the same save
   * an editor makes, with the same validation and the same version
   * entry.
   *
   * It only enables once React has re-rendered with the changed form,
   * so this waits for that rather than firing at a disabled button.
   */
  const save = React.useCallback(() => {
    let tries = 0;

    const press = () => {
      const button = Array.from(
        document.querySelectorAll<HTMLButtonElement>("button")
      ).find((element) => /^save$/i.test(element.textContent?.trim() ?? ""));

      if (button && !button.disabled) {
        button.click();
        return;
      }

      if (tries < 20) {
        tries += 1;
        window.setTimeout(press, 50);
      }
    };

    press();
  }, []);

  // Put the tab in the tablist, and keep it there as the view re-renders.
  React.useEffect(() => {
    if (model !== PAGE_UID) {
      return undefined;
    }

    const build = () => {
      const tablist = document.querySelector('[role="tablist"]');

      if (!tablist || tablist.querySelector("[data-cms-review-tab]")) {
        return;
      }

      const template = tablist.querySelector('[role="tab"]');

      if (!template) {
        return;
      }

      const clone = template.cloneNode(true) as HTMLElement;

      clone.setAttribute("data-cms-review-tab", "true");
      clone.removeAttribute("id");
      clone.removeAttribute("aria-controls");

      // A tab is a label span followed by a second, two-pixel span that
      // draws the underline when it is selected. Both are styled from
      // the button's data-state, so only the label's text is replaced:
      // writing to the button's own textContent would take the
      // underline with it, along with the label's type styling.
      const label = clone.querySelector("span");

      if (label) {
        label.textContent = TAB_LABEL;
      } else {
        clone.textContent = TAB_LABEL;
      }

      clone.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        setActive(true);
      });

      // Draft, Pending approval, Published: the order work happens in.
      tablist.insertBefore(clone, tablist.children[1] ?? null);
      tab.current = clone;

      for (const other of Array.from(tablist.querySelectorAll('[role="tab"]'))) {
        if (other !== clone) {
          other.addEventListener("click", () => setActive(false));
        }
      }
    };

    build();

    const observer = new MutationObserver(build);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      tab.current?.remove();
      tab.current = null;
    };
  }, [model]);

  // Selected styling and the hidden form. Both have to be re-applied
  // after any render of the edit view, so this effect has no dependency
  // list on purpose.
  React.useEffect(() => {
    if (model !== PAGE_UID) {
      return;
    }

    const panels = Array.from(
      document.querySelectorAll<HTMLElement>('[role="tabpanel"]')
    );

    for (const panel of panels) {
      panel.style.display = active ? "none" : "";
    }

    setHost(panels[0]?.parentElement ?? null);


    if (tab.current) {
      tab.current.setAttribute("aria-selected", String(active));
      tab.current.setAttribute("data-state", active ? "active" : "inactive");
    }

    // Strapi's own tab keeps its selected styling while ours is chosen,
    // which would show two tabs selected at once. Deselect it for as
    // long as we are the chosen one, remembering what it was so it can
    // be handed back exactly as found. React re-selects it on its next
    // render, which is why this effect re-applies on every render.
    const tablist = document.querySelector('[role="tablist"]');

    const others = Array.from(
      tablist?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []
    ).filter((other) => other !== tab.current);

    if (active) {
      for (const other of others) {
        if (!other.hasAttribute("data-cms-review-was")) {
          other.setAttribute(
            "data-cms-review-was",
            `${other.getAttribute("aria-selected")}|${other.getAttribute(
              "data-state"
            )}`
          );
        }

        other.setAttribute("aria-selected", "false");
        other.setAttribute("data-state", "inactive");
      }

      return;
    }

    // Strapi's tabs own their own state again — with one exception.
    // Radix never knew our tab existed, so it still thinks whichever
    // tab was selected before still is. Going back to that one is not a
    // change as far as Radix is concerned, so it does not re-render and
    // nothing undoes the deselection above. Putting it back is only
    // right when no tab is selected; when Radix has selected one,
    // restoring would overwrite a real choice with a stale one.
    const somethingSelected = others.some(
      (other) => other.getAttribute("data-state") === "active"
    );

    for (const other of others) {
      const was = other.getAttribute("data-cms-review-was");

      if (!was) {
        continue;
      }

      if (!somethingSelected) {
        const [selected, state] = was.split("|");

        other.setAttribute("aria-selected", selected);
        other.setAttribute("data-state", state);
      }

      other.removeAttribute("data-cms-review-was");
    }
  });

  if (model !== PAGE_UID || !documentId || !active || !host) {
    return null;
  }

  return ReactDOM.createPortal(
    <ReviewScreen
      documentId={documentId}
      values={context?.form?.values}
      components={context?.components ?? {}}
      onChange={context?.form?.onChange}
      onSave={save}
      canEdit={Boolean(context?.form?.onChange) && !context?.form?.disabled}
    />,
    host
  );
};

export default ReviewTab;
