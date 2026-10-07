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

/**
 * Which site this write leaves the bubble on.
 *
 * A prefix is unique per site, so the check needs both — and an update
 * that touches only the prefix carries no site, which has to be read
 * from the row as it stands.
 */
const siteOf = async (event: any): Promise<string | undefined> => {
  if (event.params?.data?.site) {
    return event.params.data.site;
  }

  const id = event.params?.where?.id;

  if (!id) {
    return undefined;
  }

  const row = (await strapi.db.query("api::bubble.bubble").findOne({
    where: { id },
    select: ["site"],
  })) as { site?: string } | null;

  return row?.site;
};

export default {
  async beforeCreate(event: any) {
    validate(event.params.data);

    const { prefix, site } = event.params.data ?? {};

    if (prefix && site) {
      await assertPrefixIsFree(strapi, prefix, site);
    }
  },

  async beforeUpdate(event: any) {
    validate(event.params.data);

    const prefix = event.params.data?.prefix;

    if (!prefix) {
      return;
    }

    const site = await siteOf(event);

    if (site) {
      await assertPrefixIsFree(
        strapi,
        prefix,
        site,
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
