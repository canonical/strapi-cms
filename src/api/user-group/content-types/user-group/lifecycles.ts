import { errors } from "@strapi/utils";

import { syncGroupGrants } from "../../../../groups";

const { ApplicationError } = errors;

/**
 * Saving a group applies it straight away, so adding somebody and them
 * having the roles are the same action rather than two.
 *
 * The sweep runs after the write rather than against the data being
 * written: membership and roles are relations, and what they look like
 * after Strapi has settled the connect/disconnect payloads is the only
 * version worth reading.
 */

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

const validate = (data: any) => {
  if (data?.slug === undefined) {
    return;
  }

  if (!SLUG_PATTERN.test(data.slug ?? "")) {
    throw new ApplicationError(
      `"${data.slug}" is not a valid slug. Use lowercase letters, ` +
        "numbers and hyphens, starting with a letter or number."
    );
  }
};

export default {
  async beforeCreate(event: any) {
    validate(event.params.data);
  },

  async beforeUpdate(event: any) {
    validate(event.params.data);
  },

  async afterCreate() {
    await syncGroupGrants(strapi);
  },

  async afterUpdate() {
    await syncGroupGrants(strapi);
  },

  async afterDelete() {
    await syncGroupGrants(strapi);
  },
};
