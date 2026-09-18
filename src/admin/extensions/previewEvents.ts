/**
 * Shared between the version panel and the preview dock: the panel says
 * what is happening, the dock owns the spinner and the timing.
 *
 * Three things can ask for a refresh, and they do not all want the same
 * wait:
 *
 *   arm     something is under way that will replace the document. Put
 *           the spinner up now and refresh the moment the new content
 *           lands, rather than after a fixed wait.
 *   settle  that work has finished on the server. The new content may
 *           not have reached the form yet, so this does not refresh on
 *           the spot — it gives the form a moment to arrive, and
 *           refreshes anyway if nothing does. Restoring a version
 *           identical to the one on screen ends here.
 *   now     refresh straight away, for something already complete.
 */
export const PREVIEW_REFRESH_EVENT = "cms:preview-refresh";

export type PreviewPhase = "arm" | "settle" | "now";

export const requestPreviewRefresh = (phase: PreviewPhase) => {
  window.dispatchEvent(
    new CustomEvent(PREVIEW_REFRESH_EVENT, { detail: { phase } })
  );
};

/**
 * Quiet period before a typed edit reaches the website. This one is a
 * real wait: it is there so a burst of typing settles into one request
 * rather than one per keystroke.
 */
export const PREVIEW_TYPING_DELAY = 2000;

/**
 * How long "settle" waits for the new content to reach the form before
 * refreshing without it.
 *
 * A write finishing and the form being rebuilt from it are two separate
 * moments, and the second one has no event. Refreshing at the first
 * moment sends the values the form is about to replace — which is how
 * the preview ended up a version behind.
 */
export const PREVIEW_SETTLE_GRACE = 400;

/**
 * Ceiling on an armed refresh. Nothing should reach it — "settle" ends
 * the wait — but a spinner that can never stop is worse than one that
 * gives up.
 */
export const PREVIEW_ARM_TIMEOUT = 8000;
