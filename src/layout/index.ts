import type { Core } from "@strapi/strapi";

/**
 * Keep the fields a content type calls invisible out of the edit form.
 *
 * `pluginOptions: { "content-manager": { visible: false } }` on an
 * attribute is meant to say "this is bookkeeping, not something anybody
 * types". It holds for the list view, but the edit view is laid out
 * from a stored configuration, and Strapi appends each new attribute to
 * that layout as visible without consulting the flag. So the schema
 * says hidden and the form shows it anyway.
 *
 * That is worse than clutter here: `review_status` is one of those
 * fields, and a form that offers it invites somebody to set a page to
 * approved by hand. It would not get them a publish — the approval is
 * checked against a fingerprint of the content, which they would have
 * to forge — but a gate should not have a handle on the wrong side.
 *
 * So the stored layout is brought back in line at boot: the flagged
 * fields are marked hidden and dropped from the rows they were added
 * to. Anything a person has deliberately arranged is left alone.
 */

const STORE_KEY = "configuration_content_types::api::page.page";

type Layout = { name?: string; size?: number };

type Configuration = {
  metadatas?: Record<string, { edit?: Record<string, unknown> }>;
  layouts?: { edit?: Layout[][] };
};

/** The attributes whose schema asks for them to be out of sight. */
const hiddenBySchema = (strapi: Core.Strapi, uid: string) => {
  const contentType = strapi.contentTypes[uid as never] as
    | { attributes?: Record<string, any> }
    | undefined;

  return new Set(
    Object.entries(contentType?.attributes ?? {})
      .filter(
        ([, attribute]) =>
          attribute?.pluginOptions?.["content-manager"]?.visible === false
      )
      .map(([name]) => name)
  );
};

export const hideInternalFields = async (strapi: Core.Strapi) => {
  const uid = "api::page.page";
  const hidden = hiddenBySchema(strapi, uid);

  if (hidden.size === 0) {
    return;
  }

  const store = strapi.store({ type: "plugin", name: "content_manager" });
  const configuration = (await store.get({ key: STORE_KEY })) as
    | Configuration
    | undefined;

  if (!configuration) {
    return;
  }

  let changed = false;

  for (const name of hidden) {
    const edit = configuration.metadatas?.[name]?.edit;

    if (edit && edit.visible !== false) {
      edit.visible = false;
      changed = true;
    }
  }

  const rows = configuration.layouts?.edit;

  if (rows) {
    const kept = rows
      .map((row) => row.filter((field) => !hidden.has(field.name ?? "")))
      .filter((row) => row.length > 0);

    if (kept.length !== rows.length || kept.some((row, i) => row.length !== rows[i]?.length)) {
      configuration.layouts!.edit = kept;
      changed = true;
    }
  }

  if (!changed) {
    return;
  }

  await store.set({ key: STORE_KEY, value: configuration });

  strapi.log.info(
    `Hid ${[...hidden].join(", ")} from the page edit form, as the schema asks`
  );
};
