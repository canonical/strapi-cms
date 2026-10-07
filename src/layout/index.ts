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
  metadatas?: Record<
    string,
    { edit?: Record<string, unknown>; list?: Record<string, unknown> }
  >;
  layouts?: { edit?: Layout[][]; list?: string[] };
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

/**
 * The fields that set a page up rather than fill it in, in form order.
 *
 * `owner` belongs with these: it says who is answerable for the page,
 * which is the same kind of statement as which theme it uses or whether
 * it shows the nav — not something you write, something you set.
 */
const SETTINGS_FIELDS = ["site", "theme", "show_navigation", "show_footer"];

/** Strapi's edit grid is twelve columns wide. */
const ROW_WIDTH = 12;

/**
 * Put `owner` in with the page's settings.
 *
 * Strapi appends a new attribute to the end of the stored layout, which
 * for the page means after `sections` — past the whole body of the
 * page, where nobody setting one up would look. This moves it up beside
 * the other settings and leaves every other field where it was.
 *
 * Idempotent, so somebody who drags it somewhere else keeps their
 * arrangement: it only acts while the field is still sitting after the
 * content.
 */
export const placeOwnerWithSettings = async (strapi: Core.Strapi) => {
  const store = strapi.store({ type: "plugin", name: "content_manager" });
  const configuration = (await store.get({ key: STORE_KEY })) as
    | Configuration
    | undefined;

  const rows = configuration?.layouts?.edit;

  if (!rows) {
    return;
  }

  const lastSettingsRow = rows.reduce(
    (found, row, index) =>
      row.some((field) => SETTINGS_FIELDS.includes(field.name ?? ""))
        ? index
        : found,
    -1
  );

  const ownerRow = rows.findIndex((row) =>
    row.some((field) => field.name === "owner")
  );

  // Not laid out yet, or already up with the settings.
  if (lastSettingsRow === -1 || ownerRow === -1 || ownerRow <= lastSettingsRow) {
    return;
  }

  const owner = rows[ownerRow].find((field) => field.name === "owner")!;

  const without = rows
    .map((row) => row.filter((field) => field.name !== "owner"))
    .filter((row) => row.length > 0);

  const target = without[lastSettingsRow];
  const used = target.reduce((total, field) => total + (field.size ?? 0), 0);

  if (used + (owner.size ?? 6) <= ROW_WIDTH) {
    target.push(owner);
  } else {
    without.splice(lastSettingsRow + 1, 0, [owner]);
  }

  configuration!.layouts!.edit = without;

  await store.set({ key: STORE_KEY, value: configuration });

  strapi.log.info("Moved the page owner field up with the page settings");
};

/**
 * Show the email beside the name in the owner picker.
 *
 * The content manager fetches exactly one field for a relation — the
 * `mainField` — and renders that as the label. Nothing else is even
 * selected, so no amount of front-end work can put a second value next
 * to it: `relations.js` builds `fieldsToSelect` from the main field and
 * three internals and that is all the picker ever sees.
 *
 * Which matters here because people share first names. "Maya" is not
 * enough to pick the right owner, and getting it wrong hands the page
 * to somebody who then has to approve it.
 *
 * So the label is composed on the way out. The response rows are joined
 * back to their users in one query and the main field is rewritten to
 * carry both. The picker goes on rendering a single string, and that
 * string now says which Maya.
 */
/** Which field the page form uses as a relation's label. */
const mainFieldFor = async (strapi: Core.Strapi, attribute: string) => {
  const store = strapi.store({ type: "plugin", name: "content_manager" });
  const configuration = (await store.get({ key: STORE_KEY })) as
    | Configuration
    | undefined;

  const metadata = configuration?.metadatas?.[attribute]?.edit as
    | { mainField?: string }
    | undefined;

  return metadata?.mainField || "firstname";
};

const OWNER_PICKER = /^\/content-manager\/relations\/api::page\.page(\/[^/]+)?\/owner$/;

export const registerOwnerLabels = (strapi: Core.Strapi) => {
  strapi.server.use(async (ctx: any, next: any) => {
    await next();

    if (ctx.method !== "GET" || !OWNER_PICKER.test(ctx.path)) {
      return;
    }

    const rows = ctx.body?.results ?? (ctx.body?.data ? [ctx.body.data] : []);

    if (!Array.isArray(rows) || rows.length === 0) {
      return;
    }

    const ids = rows.map((row: any) => row?.id).filter(Boolean);

    if (ids.length === 0) {
      return;
    }

    const users = await strapi.db.query("admin::user").findMany({
      where: { id: { $in: ids } },
      select: ["id", "firstname", "lastname", "email"],
    });

    const byId = new Map(users.map((user: any) => [user.id, user]));

    // The key the panel reads as the label. The server narrows what it
    // selects for people who cannot read admin users — `sanitizeMainField`
    // substitutes `documentId`, which is why they were shown a string of
    // random characters — but the panel still looks for the field its own
    // configuration names. Writing that key fills it in for everybody,
    // and leaves `documentId` alone so the value the form submits is
    // still the right one.
    const label = await mainFieldFor(strapi, "owner");

    for (const row of rows) {
      const user = byId.get(row?.id);

      if (!user) {
        continue;
      }

      const name =
        [user.firstname, user.lastname].filter(Boolean).join(" ").trim() ||
        user.email;

      row[label] = user.email ? `${name} — ${user.email}` : name;
    }
  });

  strapi.log.info("The page owner picker shows names with their email");
};

/** The stored layout for any content type. */
const layoutKey = (uid: string) => `configuration_content_types::${uid}`;

/**
 * Put a field where it belongs, rather than wherever Strapi appended it.
 *
 * Strapi adds a new attribute to the end of the stored edit layout. For
 * a content type with thirty fields that is below everything, which is
 * how the engage body ended up under `is_static` — present, visible,
 * and nowhere anybody would look for it.
 *
 * Idempotent, and only ever moves a field that is still sitting after
 * the one it should precede, so an arrangement somebody has chosen is
 * left alone.
 */
const placeFieldBefore = async (
  strapi: Core.Strapi,
  uid: string,
  field: string,
  before: string
) => {
  const store = strapi.store({ type: "plugin", name: "content_manager" });
  const key = layoutKey(uid);
  const configuration = (await store.get({ key })) as Configuration | undefined;

  const rows = configuration?.layouts?.edit;

  if (!rows) {
    return;
  }

  const at = rows.findIndex((row) =>
    row.some((entry) => entry.name === field)
  );
  const target = rows.findIndex((row) =>
    row.some((entry) => entry.name === before)
  );

  if (at === -1 || target === -1 || at <= target) {
    return;
  }

  const moved = rows[at].find((entry) => entry.name === field)!;

  const without = rows
    .map((row) => row.filter((entry) => entry.name !== field))
    .filter((row) => row.length > 0);

  const landing = without.findIndex((row) =>
    row.some((entry) => entry.name === before)
  );

  without.splice(landing, 0, [moved]);

  configuration!.layouts!.edit = without;

  await store.set({ key, value: configuration });

  strapi.log.info(`Moved ${field} above ${before} on the ${uid} form`);
};

/**
 * The engage body sits where the body is read, not at the bottom.
 *
 * `sections` superseded `body`, so it goes directly above it: the
 * blocks are what an author fills in, and the HTML underneath is only
 * there for pages migrated before there were blocks.
 */
export const placeEngageSections = async (strapi: Core.Strapi) =>
  placeFieldBefore(
    strapi,
    "api::engage-page.engage-page",
    "sections",
    "body"
  );


/**
 * Show which site a page is on, in the list of pages.
 *
 * One Strapi now publishes to four websites, and the list showed only
 * the route — which is ambiguous by design, because the same path can
 * exist on more than one of them. Without this an editor has to open a
 * page, or know the prefixes by heart, to tell whose it is.
 *
 * The column reads the page's own `site`, written beside `bubble_slug`
 * whenever the bubble is worked out from the route. A list column can
 * only name one of the content type's own fields; it cannot reach
 * through the bubble relation to the site on the far side.
 *
 * Inserted after `route`, since the two answer the same question —
 * where this page lives — and read together.
 */
export const showSiteInPageList = async (strapi: Core.Strapi) => {
  const store = strapi.store({ type: "plugin", name: "content_manager" });
  const configuration = (await store.get({ key: STORE_KEY })) as
    | Configuration
    | undefined;

  if (!configuration?.layouts) {
    return;
  }

  const list = configuration.layouts.list ?? [];

  // Not an early return when the column is already there: the metadata
  // below has to be reapplied on every boot, because Strapi rewrites it
  // from the schema whenever the content type changes and would put the
  // field back to hidden and editable.
  if (!list.includes("site")) {
    const after = list.indexOf("route");
    const at = after === -1 ? list.length : after + 1;

    configuration.layouts.list = [
      ...list.slice(0, at),
      "site",
      ...list.slice(at),
    ];
  }

  // The stored metadata decides the column header and whether it can be
  // sorted; a column with no entry is dropped when the view is read.
  const metadatas = (configuration.metadatas ??= {});
  const entry = (metadatas.site ??= {});

  entry.list = {
    ...(entry.list ?? {}),
    label: "Site",
    searchable: true,
    sortable: true,
  };

  // Put it on the form if it is not there.
  //
  // It will not be: the field was added to the schema hidden, so the
  // layout never carried it, and Strapi only appends attributes it has
  // not seen before. It goes directly above `theme`, the first of the
  // page's settings, because choosing the site is that kind of decision
  // — and because the route beside it is only meaningful once you know
  // which website it is a route on.
  const rows = configuration.layouts.edit;

  if (rows && !rows.some((row) => row.some((f) => f.name === "site"))) {
    const at = rows.findIndex((row) =>
      row.some((f) => f.name === "theme")
    );

    rows.splice(at === -1 ? rows.length : at, 0, [{ name: "site", size: 6 }]);
  }

  // Shown in the form too, and editable there: the site is the editor's
  // choice. A prefix can belong to a bubble on more than one website, so
  // the route cannot say which site a page is for — this field does, and
  // the bubble is worked out from the two together.
  entry.edit = {
    ...(entry.edit ?? {}),
    label: "Site",
    description: "Which website this page is published to.",
    visible: true,
    editable: true,
  };

  await store.set({ key: STORE_KEY, value: configuration });

  strapi.log.info("Showed the site a page belongs to, in the list and form");
};
