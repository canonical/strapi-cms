import * as React from "react";
import type { PanelComponent } from "@strapi/content-manager/strapi-admin";

import { useReviewOpen, useReviewState } from "./reviewState";

/**
 * Approve or send back, in the sidebar.
 *
 * It takes the place of the version history card while Pending approval
 * is the tab on show — a reviewer is deciding on the draft in front of
 * them, not stepping through what it used to be, and the decision
 * belongs with Publish and Save rather than under a comment box.
 *
 * Someone without review permission still sees where the page has got
 * to, but not why they cannot act on it: the review below the cards
 * already says that, and saying it twice made this card several times
 * the width of the two beside it.
 */

const CLASS = "cms-decision";

const STYLES = `
  .${CLASS} {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }

  .${CLASS}__state {
    font-size: 1.2rem;
    line-height: 1.5;
  }

  .${CLASS}__who,
  .${CLASS}__why {
    display: block;
    font-size: 1.1rem;
    line-height: 1.5;
    opacity: 0.7;
  }

  .${CLASS}__buttons {
    display: flex;
    gap: 0.8rem;
  }

  .${CLASS} button {
    background: transparent;
    border: 1px solid rgba(128, 128, 128, 0.35);
    border-radius: 4px;
    color: inherit;
    cursor: pointer;
    flex: 1 1 0;
    font-size: 1.2rem;
    padding: 0.8rem 1.2rem;
  }

  .${CLASS} button:disabled {
    cursor: default;
    opacity: 0.5;
  }

  .${CLASS}__approve:enabled {
    border-color: #0e8420;
    color: #0e8420;
  }

  .${CLASS}__reject:enabled {
    border-color: #c7162b;
    color: #c7162b;
  }

  .${CLASS}__problem {
    color: #c7162b;
    font-size: 1.2rem;
  }
`;

/**
 * What a panel of reviewers has got to, counted rather than named.
 *
 * "2 of 3 approved" is the thing somebody opening the page wants to
 * know; who is still owed is on the Pending approval tab, where there
 * is room to say it.
 */
const PANEL_WORDING = (panel: {
  totalApproved: number;
  total: number;
  rejected: number;
  totalStale: number;
}) => {
  if (panel.rejected) {
    return "Sent back by a reviewer.";
  }

  if (panel.totalStale) {
    return "The page has changed since it was approved.";
  }

  // The totals, not `approved`/`requested`: those leave the owner out,
  // so a page whose only reviewer is its owner compared 0 against 0 and
  // claimed to be approved by everyone before the owner had looked.
  return panel.totalApproved === panel.total
    ? "Approved by everyone asked. This page can be published."
    : `${panel.totalApproved} of ${panel.total} reviewers have approved.`;
};

/** What each state means, said in the editor's terms. */
const WORDING: Record<string, string> = {
  unreviewed: "Waiting for a reviewer.",
  approved: "Approved. This page can be published.",
  stale: "Approved earlier, but the page has changed since.",
  rejected: "Sent back with comments.",
};

const Decision = ({ documentId }: { documentId: string }) => {
  const {
    state,
    review,
    panel,
    myDecision,
    canReview,
    blocked,
    busy,
    problem,
    decide,
  } = useReviewState(documentId);

  React.useEffect(() => {
    const styles = document.createElement("style");
    styles.textContent = STYLES;
    document.head.appendChild(styles);

    return () => styles.remove();
  }, []);

  return (
    <div className={CLASS}>
      <p className={`${CLASS}__state`}>
        <strong>
          {panel && !panel.empty
            ? PANEL_WORDING(panel)
            : WORDING[state] ?? WORDING.unreviewed}
        </strong>
        {review.reviewed_by && state !== "unreviewed" ? (
          <span className={`${CLASS}__who`}>
            {review.reviewed_by}
            {review.reviewed_at
              ? ` · ${new Date(review.reviewed_at).toLocaleDateString()}`
              : ""}
          </span>
        ) : null}
      </p>

      {problem ? <p className={`${CLASS}__problem`}>{problem}</p> : null}

      {canReview ? (
        <>
          <div className={`${CLASS}__buttons`}>
            <button
              type="button"
              className={`${CLASS}__approve`}
              disabled={busy || Boolean(blocked) || myDecision === "approved"}
              title={blocked ?? undefined}
              onClick={() => void decide("approve")}
            >
              {myDecision === "approved" ? "You approved" : "Approve"}
            </button>
            <button
              type="button"
              className={`${CLASS}__reject`}
              disabled={busy}
              onClick={() => void decide("reject")}
            >
              {myDecision === "rejected" ? "You sent it back" : "Send back"}
            </button>
          </div>

          {blocked ? <span className={`${CLASS}__why`}>{blocked}</span> : null}
        </>
      ) : null}
    </div>
  );
};

export const DecisionPanel: PanelComponent = ({ documentId, model }) => {
  const reviewIsOpen = useReviewOpen();

  if (model !== "api::page.page" || !reviewIsOpen || !documentId) {
    return null;
  }

  return {
    title: "Review",
    content: <Decision documentId={documentId} />,
  };
};

export default DecisionPanel;
