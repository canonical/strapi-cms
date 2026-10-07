import type { Core } from "@strapi/strapi";

import { DEFAULT_SITE, isSite, type Site } from "../sites";

/**
 * Contact forms, served in the shape the site already renders.
 *
 * ubuntu.com builds its Marketo forms from `form-data.json` files
 * checked in beside the templates — 64 of them, 92 forms. The renderer
 * at `templates/shared/forms/_form-fields.html` reads one route's entry
 * out of that file and walks its fieldsets.
 *
 * So this does not invent a format. A form authored in the CMS comes
 * back as the same JSON, which means the existing template renders it
 * with no changes: the CMS becomes another source for a file the site
 * already knows how to read, rather than a second way of describing a
 * form that something then has to reconcile.
 *
 * Which is also why the field names here are the ones in those files
 * (`introText`, `noCommentsFromLead`, `fieldTitle`) rather than the
 * snake_case the CMS stores. The translation happens once, here.
 */

const UID = "api::contact-form.contact-form" as const;

/** Only the keys that carry something, so the output reads like the files. */
const compact = <T extends Record<string, unknown>>(source: T) => {
  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(source)) {
    const empty =
      value === undefined ||
      value === null ||
      value === "" ||
      value === false ||
      (Array.isArray(value) && value.length === 0);

    if (!empty) {
      out[key] = value;
    }
  }

  return out;
};

const slugify = (text: string) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

type Option = {
  option_id?: string;
  value?: string;
  label?: string;
};

type Field = {
  type?: string;
  label?: string;
  value?: string;
  field_id?: string;
  field_title?: string;
  placeholder?: string;
  is_required?: boolean;
  is_selected?: boolean;
  has_textarea?: boolean;
  options?: Option[];
};

type Fieldset = {
  title?: string;
  fieldset_id?: string;
  input_name?: string;
  input_type?: string;
  is_required?: boolean;
  no_comments_from_lead?: boolean;
  fields?: Field[];
};

const optionOf = (option: Option, type: string) =>
  compact({
    type,
    id: option.option_id,
    value: option.value ?? option.label,
    label: option.label,
  });

const fieldOf = (field: Field) => {
  // A titled block of checkboxes carries no `type` of its own in the
  // files — the renderer picks it out by having a fieldTitle.
  if (field.type === "checkbox-group") {
    return compact({
      fieldTitle: field.field_title,
      options: (field.options ?? []).map((option) =>
        optionOf(option, "checkbox")
      ),
    });
  }

  if (field.type === "select") {
    return compact({
      type: "select",
      id: field.field_id,
      label: field.label,
      isRequired: field.is_required,
      options: (field.options ?? []).map((option) =>
        compact({ value: option.value, label: option.label })
      ),
    });
  }

  return compact({
    type: field.type,
    id: field.field_id,
    label: field.label,
    value: field.value,
    placeholder: field.placeholder,
    isRequired: field.is_required,
    isSelected: field.is_selected,
    hasTextarea: field.has_textarea,
  });
};

const fieldsetOf = (fieldset: Fieldset) =>
  compact({
    title: fieldset.title,
    id: fieldset.fieldset_id || slugify(fieldset.title ?? ""),
    inputName: fieldset.input_name,
    // "none" is the CMS saying a fieldset has no collective behaviour;
    // the files say it by leaving the key out.
    inputType:
      fieldset.input_type && fieldset.input_type !== "none"
        ? fieldset.input_type
        : undefined,
    isRequired: fieldset.is_required,
    noCommentsFromLead: fieldset.no_comments_from_lead,
    fields: (fieldset.fields ?? []).map(fieldOf),
  });

/** One CMS entry as the `form` object a form-data.json file holds. */
export const toFormData = (entry: any) => {
  const settings = entry?.settings ?? {};

  const route = compact({
    templatePath: entry?.template_path,
    isModal: entry?.is_modal,
    modalId: entry?.modal_id,
    childrenPaths: Array.isArray(entry?.children_paths)
      ? entry.children_paths
      : undefined,
    formData: compact({
      title: settings.title,
      introText: settings.intro_text,
      formId: settings.form_id,
      returnUrl: settings.return_url,
      lpUrl: settings.lp_url,
      lpId: settings.lp_id,
      product: settings.product,
    }),
    fieldsets: (entry?.fieldsets ?? []).map(fieldsetOf),
  });

  return { form: { [entry?.path || "/"]: route } };
};

const POPULATE = {
  settings: true,
  fieldsets: { populate: { fields: { populate: ["options"] } } },
} as const;

/**
 * Which site is asking.
 *
 * A form belongs to one site, the way a bubble does, and each site is
 * only ever handed its own: a form written for canonical.com appearing
 * in ubuntu.com's form data would be served at a path that site does
 * not have, and the lead would go to the wrong place.
 *
 * Defaults rather than returning everything, because the safe answer to
 * "who is asking?" is not "here is all of it".
 */
export const siteFrom = (ctx: any): Site => {
  const asked = ctx?.query?.site;

  return isSite(asked) ? asked : DEFAULT_SITE;
};

export const formBySlug = async (
  strapi: Core.Strapi,
  slug: string,
  site: Site = DEFAULT_SITE
) => {
  const entry = await strapi.db.query(UID).findOne({
    where: { slug, site, publishedAt: { $notNull: true } },
    populate: POPULATE as any,
  });

  return entry ? toFormData(entry) : null;
};

/**
 * Every published form, merged into one object.
 *
 * The site asks once and gets a file it can treat exactly like the ones
 * on disk, including the childrenPaths that let one form serve a whole
 * section.
 */
export const allForms = async (
  strapi: Core.Strapi,
  site: Site = DEFAULT_SITE
) => {
  // No `limit`, which the query engine reads as "all of them".
  //
  // Not `limit: -1`: that is the *document* service's way of saying it,
  // and this is the query engine, which passes the number through to the
  // database. SQLite takes a negative limit to mean no limit; Postgres
  // refuses it outright, so the two behaved differently until the CMS
  // moved to Postgres and every such call started failing.
  const entries = await strapi.db.query(UID).findMany({
    where: { site, publishedAt: { $notNull: true } },
    populate: POPULATE as any,
  });

  const form: Record<string, unknown> = {};

  for (const entry of entries) {
    Object.assign(form, toFormData(entry).form);
  }

  return { form };
};
