/**
 * Notices when the content manager writes a document, and says so.
 *
 * Several things in the edit view need to react to a save — the preview
 * has new content to fetch, the version panel has a new entry to show —
 * and Strapi offers no hook for it. Watching `document.updatedAt` does
 * not work either: it never changes for a component mounted in the edit
 * view header, which is where the preview lives. So the write is
 * observed at the network layer instead, and broadcast.
 *
 * The patch is installed once for the life of the page rather than by
 * whichever component happens to want it. A component that installed it
 * would take it away again on unmount, and everything else listening
 * would quietly stop hearing about saves.
 */

/** A write has been sent. Nothing has changed on the server yet. */
export const DOCUMENT_SAVING_EVENT = "cms:document-saving";

/** The write succeeded: the document, and its history, have moved on. */
export const DOCUMENT_SAVED_EVENT = "cms:document-saved";

/** Saves, publishes, unpublishes and discards all go through here. */
const DOCUMENT_URL = /\/content-manager\/(collection|single)-types\//;

const describe = (args: Parameters<typeof fetch>) => {
  const [input, init] = args;

  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;

  const method = (
    init?.method ?? (input instanceof Request ? input.method : "GET")
  ).toUpperCase();

  return { url, method };
};

let installed = false;

export const watchDocumentWrites = () => {
  if (installed) {
    return;
  }

  installed = true;

  const original = window.fetch;

  window.fetch = async (...args: Parameters<typeof fetch>) => {
    let isWrite = false;

    try {
      const { url, method } = describe(args);

      isWrite =
        (method === "POST" || method === "PUT") && DOCUMENT_URL.test(url);

      if (isWrite) {
        window.dispatchEvent(new CustomEvent(DOCUMENT_SAVING_EVENT));
      }
    } catch {
      // Never let observation break the request itself.
    }

    const response = await original(...args);

    if (isWrite && response.ok) {
      window.dispatchEvent(new CustomEvent(DOCUMENT_SAVED_EVENT));
    }

    return response;
  };
};
