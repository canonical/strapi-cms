/**
 * An engage page takes its history with it when it is deleted.
 *
 * A snapshot points at its page by documentId rather than by a relation,
 * because a page has one row per status and a relation would have to
 * pick one of them. Nothing cascades from a plain column, so the
 * clearing up is done here — the same arrangement ordinary pages have.
 */
import { deleteVersionsFor } from "../../../../versions";

const UID = "api::engage-page.engage-page" as const;

export default {
  async afterDelete(event: { result?: { documentId?: string } }) {
    await deleteVersionsFor(strapi, event.result?.documentId, UID);
  },
};
