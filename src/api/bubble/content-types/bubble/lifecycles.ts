import { errors } from "@strapi/utils";

import { forgetBubblePrefixes, syncBubbleRoles } from "../../../../bubbles";
import { assertPrefixIsFree } from "../../../../sites";
import { ROUTE_PATTERN } from "../../../../utils/route";

const { ApplicationError } = errors;

/**
 * Saving a bubble rebuilds its admin roles, so a new bubble is grantable
 * in Settings → Users straight away, and renaming or moving one carries
 * through to the role names rather than leaving them stale.
 */

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

const validate = (data: any) => {
  if (data?.slug !== undefined) {
    if (!SLUG_PATTERN.test(data.slug ?? "")) {
      throw new ApplicationError(
        `"${data.slug}" is not a valid slug. Use lowercase letters, ` +
          "numbers and hyphens, starting with a letter or number."
      );
    }
  }

  if (data?.prefix !== undefined) {
    const prefix = String(data.prefix ?? "").replace(/\/+$/, "");

    if (!ROUTE_PATTERN.test(prefix)) {
      throw new ApplicationError(
        `"${data.prefix}" is not a valid route prefix. It should look ` +
          'like "/pro".'
      );
    }

    data.prefix = prefix;
  }

};

const resync = async (strapi: any) => {
  forgetBubblePrefixes();

  try {
    await syncBubbleRoles(strapi);
  } catch (error) {
    // Never block the write on role housekeeping; the next boot will
    // pick it up, and the log says what went wrong.
    strapi.log.error(
      `Could not sync the bubble roles: ${(error as Error).message}`
    );
  }
};

/** The bubble being written, so its own prefix is not a clash. */
const documentIdOf = async (event: any): Promise<string | undefined> => {
  const { data, where } = event.params;

  if (data?.documentId) {
    return data.documentId;
  }

  if (where?.id === undefined) {
    return undefined;
  }

  const row = await strapi.db.query("api::bubble.bubble").findOne({
    where: { id: where.id },
    select: ["documentId"],
  });

  return row?.documentId;
};

export default {
  async beforeCreate(event: any) {
    validate(event.params.data);

    if (event.params.data?.prefix) {
      await assertPrefixIsFree(strapi, event.params.data.prefix);
    }
  },

  async beforeUpdate(event: any) {
    validate(event.params.data);

    if (event.params.data?.prefix) {
      await assertPrefixIsFree(
        strapi,
        event.params.data.prefix,
        await documentIdOf(event)
      );
    }
  },

  async afterCreate() {
    await resync(strapi);
  },

  async afterUpdate() {
    await resync(strapi);
  },

  async afterDelete() {
    await resync(strapi);
  },
};
