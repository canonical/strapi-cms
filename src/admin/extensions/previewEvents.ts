/**
 * Shared between the version panel and the preview dock: the panel asks
 * for a refresh, the dock owns the spinner and the timing.
 */
export const PREVIEW_REFRESH_EVENT = "cms:preview-refresh";

/** How long the preview waits before asking the website for the page. */
export const PREVIEW_REFRESH_DELAY = 3500;
