import * as React from "react";
import { useFetchClient } from "@strapi/strapi/admin";

import { DOCUMENT_SAVED_EVENT } from "./documentEvents";

/**
 * The review of one page, shared by the two places that show it.
 *
 * The Pending approval screen and the decision card in the sidebar are
 * mounted by different extension points, in different trees, with no
 * common ancestor to hang a provider on. So each reads the review
 * through this hook and they keep step through events rather than
 * through React.
 */

const TAB_EVENT = "cms:review-tab";
const CHANGED_EVENT = "cms:review-changed";

let tabOpen = false;

/** Said by the Pending approval tab as it opens and closes. */
export const setReviewOpen = (next: boolean) => {
  if (next === tabOpen) {
    return;
  }

  tabOpen = next;
  window.dispatchEvent(new CustomEvent(TAB_EVENT, { detail: next }));
};

export const useReviewOpen = () => {
  const [isOpen, setIsOpen] = React.useState(tabOpen);

  React.useEffect(() => {
    const heard = (event: Event) =>
      setIsOpen(Boolean((event as CustomEvent<boolean>).detail));

    window.addEventListener(TAB_EVENT, heard);
    // Something may have opened it between render and effect.
    setIsOpen(tabOpen);

    return () => window.removeEventListener(TAB_EVENT, heard);
  }, []);

  return isOpen;
};

/** Tells every reader of a review that it has moved on. */
const announceChange = () =>
  window.dispatchEvent(new CustomEvent(CHANGED_EVENT));

export type Comment = {
  id: number;
  section_index: number | null;
  section_label?: string;
  body: string;
  author?: string;
  resolved?: boolean;
};

export type Review = {
  review_status?: string;
  reviewed_by?: string;
  reviewed_at?: string;
};

export type Reviewer = {
  id: number;
  reviewer_id: number;
  reviewer_name?: string;
  reviewer_email?: string;
  requested_by_name?: string;
  decision: "pending" | "approved" | "rejected";
  decided_at?: string;
  signature?: string;
  /** Whether this decision was given against the page as it stands. */
  current?: boolean;
};

export type Panel = {
  empty: boolean;
  /**
   * The named reviewers only. The owner is counted separately by the
   * publish gate, so anything shown to a person uses `total` and
   * `totalApproved` instead — see PanelState in src/review/reviewers.
   */
  requested: number;
  approved: number;
  rejected: number;
  pending: number;
  stale: number;
  /** Everybody the page is waiting on, owner included. */
  total: number;
  totalApproved: number;
  totalStale: number;
  ownerRequired: boolean;
  ownerApproved: boolean;
  state: "unreviewed" | "approved" | "stale" | "rejected";
  reviewers: Reviewer[];
};

export type Person = { id: number; name: string; email: string };

export type Change = {
  kind: "added" | "changed" | "removed";
  position: number | null;
  what: string;
};

export const useReviewState = (documentId: string | undefined) => {
  const { get, post, put } = useFetchClient();

  const [state, setState] = React.useState("unreviewed");
  const [review, setReview] = React.useState<Review>({});
  const [comments, setComments] = React.useState<Comment[]>([]);
  const [changes, setChanges] = React.useState<Change[]>([]);
  const [against, setAgainst] = React.useState("published");
  const [canReview, setCanReview] = React.useState(false);
  const [canRequest, setCanRequest] = React.useState(false);
  const [panel, setPanel] = React.useState<Panel | null>(null);
  const [myDecision, setMyDecision] = React.useState<string | null>(null);
  const [blocked, setBlocked] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!documentId) {
      return;
    }

    try {
      const response = await get(`/page-review/${documentId}`);
      const data = (response?.data as { data?: Record<string, unknown> })?.data;

      setState(String(data?.state ?? "unreviewed"));
      setReview((data?.review as Review) ?? {});
      setComments((data?.comments as Comment[]) ?? []);
      setChanges((data?.changes as Change[]) ?? []);
      setAgainst(String(data?.against ?? "published"));
      setCanReview(Boolean(data?.canReview));
      setCanRequest(Boolean(data?.canRequest));
      setPanel((data?.panel as Panel) ?? null);
      setMyDecision((data?.myDecision as string | null) ?? null);
      setBlocked((data?.approvalBlock as string | null) ?? null);
      setProblem(null);
    } catch {
      setProblem("Could not load the review.");
    }
  }, [get, documentId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    const reload = () => void load();

    // A save moves the review on: the approved fingerprint stops
    // matching and the diff has something new in it. A decision moves
    // it on for whoever else is showing the same review.
    window.addEventListener(DOCUMENT_SAVED_EVENT, reload);
    window.addEventListener(CHANGED_EVENT, reload);

    return () => {
      window.removeEventListener(DOCUMENT_SAVED_EVENT, reload);
      window.removeEventListener(CHANGED_EVENT, reload);
    };
  }, [load]);

  const run = React.useCallback(
    async (work: () => Promise<unknown>) => {
      setBusy(true);
      setProblem(null);

      try {
        await work();
        await load();
        announceChange();
      } catch (error) {
        const said = (
          error as { response?: { data?: { error?: { message?: string } } } }
        )?.response?.data?.error?.message;

        setProblem(said ?? "That did not work. Try again.");
      } finally {
        setBusy(false);
      }
    },
    [load]
  );

  const decide = React.useCallback(
    (decision: "approve" | "reject") =>
      run(() => post(`/page-review/${documentId}/${decision}`, {})),
    [run, post, documentId]
  );

  const addComment = React.useCallback(
    (body: string, sectionIndex: number | null, sectionLabel: string) =>
      run(() =>
        post(`/page-review/${documentId}/comments`, {
          body,
          section_index: sectionIndex,
          section_label: sectionLabel,
        })
      ),
    [run, post, documentId]
  );

  /** Look somebody up to ask them. Not a mutation, so it skips `run`. */
  const findPeople = React.useCallback(
    async (query: string): Promise<Person[]> => {
      try {
        const response = await get(
          `/page-review/people/search?q=${encodeURIComponent(query)}`
        );

        return ((response?.data as { data?: Person[] })?.data ?? []) as Person[];
      } catch {
        return [];
      }
    },
    [get]
  );

  const requestReviews = React.useCallback(
    (userIds: number[]) =>
      run(() => post(`/page-review/${documentId}/reviewers`, { userIds })),
    [run, post, documentId]
  );

  const setResolved = React.useCallback(
    (id: number, resolved: boolean) =>
      run(() => put(`/page-review/comments/${id}`, { resolved })),
    [run, put]
  );

  return {
    state,
    review,
    comments,
    changes,
    against,
    canReview,
    canRequest,
    panel,
    myDecision,
    blocked,
    busy,
    problem,
    load,
    decide,
    findPeople,
    requestReviews,
    addComment,
    setResolved,
  };
};
