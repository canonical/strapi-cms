import type { Core } from "@strapi/strapi";

import { DEFAULT_SITE, isSite, type Site } from "../sites";

/**
 * Engage pages, served as the metadata dict ubuntu.com already renders.
 *
 * These pages live in a Discourse category today. The flow there is a
 * Data Explorer query returning rows of cooked HTML, BeautifulSoup
 * reading a two-column Key/Value table out of each post, and the result
 * handed to `templates/engage/*` as a flat `metadata` dict. The table is
 * the schema, and the parser is the only thing standing between it and
 * the templates.
 *
 * So nothing here invents a format either. A page authored in the CMS
 * comes back as the same dict, with the same keys — `topic_name`,
 * `noCommentsFromLead`-style camel where Discourse used it, comma
 * strings where the templates call `.split(",")`. The existing views and
 * templates then need no changes at all, which is what makes this
 * migratable one page at a time rather than all at once.
 *
 * The one thing it does not reproduce is Discourse's own identifiers:
 * `topic_id` and `topic_path` point at a forum topic that does not
 * exist for a CMS page. They come back empty, and the templates that
 * use them degrade to not offering an "edit this page" link.
 */

const UID = "api::engage-page.engage-page" as const;

/** Discourse stores these as comma-separated strings; the CMS as lists. */
const asList = (value: unknown): string =>
  Array.isArray(value)
    ? value.map((entry) => String(entry).trim()).filter(Boolean).join(", ")
    : String(value ?? "");

/** The templates test `== "true"`, so booleans go back as those strings. */
const asFlag = (value: unknown): string => (value ? "true" : "false");

/**
 * Keys the views read without checking first.
 *
 * `metadata["language"]`, `metadata["type"]` and
 * `metadata["resource_url"]` are bare subscripts in views.py — a
 * missing one is a 500 rather than a blank — so these are always sent,
 * empty or not.
 */
const ALWAYS = new Set(["language", "type", "resource_url"]);

/**
 * One CMS entry as the metadata dict.
 *
 * Empty keys are left out. Discourse's metadata is a table an editor
 * adds rows to, so a key being *there* is itself the signal, and the
 * templates read it that way: `{% if "youtube_id" in metadata %}` asks
 * whether the row exists, not whether it has anything in it. Sending
 * every key always — which an earlier version did, to protect the bare
 * subscripts — put an empty id into the YouTube embed and rendered a
 * broken player on every page without a video.
 */
const compact = (source: Record<string, unknown>) => {
  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(source)) {
    const empty =
      value === undefined ||
      value === null ||
      value === "" ||
      value === false;

    if (!empty || ALWAYS.has(key)) {
      out[key] = value ?? "";
    }
  }

  return out;
};

export const toMetadata = (entry: any): Record<string, unknown> =>
  compact({
    path: entry?.path ?? "",
    topic_name: entry?.topic_name ?? "",
    subtitle: entry?.subtitle ?? "",
    type: entry?.type ?? "",
    active: asFlag(entry?.active),
    language: entry?.language || "en",
    tags: asList(entry?.tags),
    publish_date: entry?.publish_date ?? "",
    created_at: entry?.createdAt ?? "",

    image: entry?.image ?? "",
    image_width: entry?.image_width ?? "",
    image_height: entry?.image_height ?? "",
    banner_class: entry?.banner_class ?? "",
    meta_image: entry?.meta_image ?? "",
    meta_copydoc: entry?.meta_copydoc ?? "",

    youtube_id: entry?.youtube_id ?? "",
    vimeo_id: entry?.vimeo_id ?? "",
    webinar_code: entry?.webinar_code ?? "",
    channel_id: entry?.channel_id ?? "",

    form_id: entry?.form_id ?? "",
    form_cta: entry?.form_cta ?? "",
    primary_link: entry?.primary_link ?? "",
    primary_cta: entry?.primary_cta ?? "",

    resource_url: entry?.resource_url ?? "",
    // A flag is a row that exists in Discourse, so a false one is no
    // row at all. `contact_form_only` is read as both, and the views
    // short-circuit on its absence.
    contact_form_only: entry?.contact_form_only ? "true" : false,
    access_to_content: entry?.access_to_content ? "true" : false,
    thank_you_text: entry?.thank_you_text ?? "",

    related_urls: asList(entry?.related_urls),
    is_static: entry?.is_static ? "true" : false,

    sections: entry?.sections ?? [],
    body: entry?.body ?? "",
    body_html: "",

    updated: entry?.updatedAt ?? "",
    created: entry?.createdAt ?? "",
  });

export const siteFrom = (ctx: any): Site => {
  const asked = ctx?.query?.site;

  return isSite(asked) ? asked : DEFAULT_SITE;
};

type IndexQuery = {
  site: Site;
  limit: number;
  offset: number;
  type?: string;
  language?: string;
  tags?: string[];
  includeInactive?: boolean;
};

/**
 * The listing, with the counts the index needs.
 *
 * `get_index` in the Discourse parser returns four things and the view
 * uses all of them: the rows, how many exist in total, how many are
 * active, and how many matched the current filter. The last is what
 * drives the pager, and it is not the same as the first.
 */
export const index = async (strapi: Core.Strapi, query: IndexQuery) => {
  const where: Record<string, unknown> = {
    site: query.site,
    publishedAt: { $notNull: true },
  };

  if (!query.includeInactive) {
    where.active = true;
  }

  if (query.type) {
    where.type = query.type;
  }

  if (query.language) {
    where.language = query.language;
  }

  const all = (await strapi.db.query(UID).findMany({
    where,
    orderBy: { publish_date: "desc" },
    populate: { sections: true } as any,
    limit: -1,
  })) as any[];

  // Tags are a list on each page; matching any of the asked-for ones is
  // what the Discourse query does, so it is what this does.
  const wanted = (query.tags ?? [])
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);

  const matched = wanted.length
    ? all.filter((entry) =>
        (entry.tags ?? []).some((tag: string) =>
          wanted.includes(String(tag).trim().toLowerCase())
        )
      )
    : all;

  const page =
    query.limit < 0
      ? matched
      : matched.slice(query.offset, query.offset + query.limit);

  const total = await strapi.db.query(UID).count({
    where: { site: query.site, publishedAt: { $notNull: true } },
  });

  const active = await strapi.db.query(UID).count({
    where: { site: query.site, publishedAt: { $notNull: true }, active: true },
  });

  return {
    pages: page.map(toMetadata),
    total_count: total,
    active_count: active,
    current_total: matched.length,
  };
};

export const byPath = async (
  strapi: Core.Strapi,
  path: string,
  site: Site = DEFAULT_SITE,
  status: "published" | "draft" = "published"
) => {
  const where: Record<string, unknown> = { path, site };

  if (status === "published") {
    where.publishedAt = { $notNull: true };
  }

  const entry = await strapi.db.query(UID).findOne({
    where,
    populate: { sections: true } as any,
  });

  return entry ? toMetadata(entry) : null;
};

/** Every tag in use, for the index's filter menu. */
export const tags = async (
  strapi: Core.Strapi,
  site: Site = DEFAULT_SITE,
  type?: string
) => {
  const where: Record<string, unknown> = {
    site,
    publishedAt: { $notNull: true },
  };

  if (type) {
    where.type = type;
  }

  const rows = (await strapi.db.query(UID).findMany({
    where,
    limit: -1,
  })) as any[];

  const found = new Set<string>();

  for (const entry of rows) {
    for (const tag of entry.tags ?? []) {
      const clean = String(tag).trim().toLowerCase();

      if (clean) {
        found.add(clean);
      }
    }
  }

  return [...found].sort();
};
