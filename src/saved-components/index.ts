/**
 * Saved components: a section kept so it can be added to other pages.
 *
 * Adding one copies it. The page gets an ordinary section, so review,
 * versions, preview and the renderer never learn that saved components
 * exist, and changing a saved component later changes no page. A live
 * link would let one edit reach every page that used it without any of
 * their owners approving it.
 *
 * The library is shared: anyone who can edit a page or an engage page
 * can save to it and add from it. Which pages a saved component fits is
 * the editor's business — it is filtered there to the kinds of section
 * that page allows.
 *
 * What is stored is the section's fields and nothing that identifies a
 * row. Component ids belong to the page the section was saved from;
 * replaying them elsewhere would have Strapi adopt that page's rows.
 * Media and relations are kept as references and looked up again on
 * the way out, so a file or form deleted since is dropped rather than
 * handed to the editor as a dangling id.
 */
import type { Core } from "@strapi/strapi";

const SAVED_UID = "api::saved-component.saved-component" as const;
const FILE_UID = "plugin::upload.file" as const;

/** The collections whose sections can be saved and added to. */
const EDITABLE = ["api::page.page", "api::engage-page.engage-page"];

/** Keys that identify a row rather than describe the content. */
const BOOKKEEPING = new Set(["id", "documentId", "__temp_key__", "__component"]);

type Row = Record<string, any>;

type Attribute = {
  type?: string;
  component?: string;
  repeatable?: boolean;
  multiple?: boolean;
  target?: string;
};

/** What to do with the two kinds of field that point at other rows. */
type Handlers = {
  relation: (
    componentUid: string,
    name: string,
    attribute: Attribute,
    entry: unknown,
    row: Row
  ) => Promise<unknown>;
  media: (attribute: Attribute, entry: unknown) => Promise<unknown>;
};

const asArray = (value: unknown): any[] =>
  Array.isArray(value) ? value : value === null || value === undefined ? [] : [value];

const attributesOf = (
  strapi: Core.Strapi,
  uid: string
): Record<string, Attribute> =>
  (strapi.components as Record<string, any>)?.[uid]?.attributes ?? {};

/**
 * A component's fields, rebuilt from its schema.
 *
 * Only attributes the schema has are carried over, which is what drops
 * the row ids and anything else the form keeps for itself. Components
 * cannot hold dynamic zones, so nested components are the only
 * recursion needed.
 */
const rebuild = async (
  strapi: Core.Strapi,
  uid: string,
  row: Row,
  handlers: Handlers
): Promise<Row> => {
  const result: Row = {};

  for (const [name, attribute] of Object.entries(attributesOf(strapi, uid))) {
    if (BOOKKEEPING.has(name)) {
      continue;
    }

    const entry = row?.[name];

    // Before the empty check: a relation the form has not touched is
    // empty there, yet still set on the row.
    if (attribute.type === "relation") {
      result[name] = await handlers.relation(uid, name, attribute, entry, row);
      continue;
    }

    if (entry === undefined) {
      continue;
    }

    if (entry === null) {
      result[name] = null;
      continue;
    }

    if (attribute.type === "component" && attribute.component) {
      const component = attribute.component;

      result[name] = attribute.repeatable
        ? await Promise.all(
            asArray(entry).map((item) =>
              rebuild(strapi, component, item, handlers)
            )
          )
        : await rebuild(strapi, component, entry, handlers);
      continue;
    }

    if (attribute.type === "media") {
      result[name] = await handlers.media(attribute, entry);
      continue;
    }

    result[name] = entry;
  }

  return result;
};

/** A relation item from the form, or one already stored. */
const documentIdOf = (item: any): unknown =>
  item?.apiData?.documentId ?? item?.documentId;

/**
 * The form's view of a section, as it should be stored.
 *
 * A relation is the awkward part. The edit form never holds the targets
 * a relation already has — it holds `{ connect, disconnect }`, the
 * changes not yet saved — so the current targets are read from the
 * component's own row and the pending changes applied on top. A section
 * added since the last save has no row, and its connects are all there
 * is.
 */
const fromForm = (strapi: Core.Strapi, uid: string, section: Row) =>
  rebuild(strapi, uid, section, {
    relation: async (componentUid, name, _attribute, entry, row) => {
      let linked: unknown[] = [];

      if (typeof row?.id === "number") {
        const stored = await strapi.db.query(componentUid as any).findOne({
          where: { id: row.id },
          populate: { [name]: true },
        });

        linked = asArray(stored?.[name]);
      }

      const pending = entry as { connect?: unknown; disconnect?: unknown };
      const gone = new Set(asArray(pending?.disconnect).map(documentIdOf));

      const kept = [...linked, ...asArray(pending?.connect)]
        .map(documentIdOf)
        .filter(
          (documentId): documentId is string =>
            typeof documentId === "string" && !gone.has(documentId)
        );

      return [...new Set(kept)].map((documentId) => ({ documentId }));
    },

    // The file is looked up again on the way out, so its id is enough.
    media: async (_attribute, entry) => {
      const ids = asArray(entry)
        .map((file) => file?.id)
        .filter((id) => typeof id === "number")
        .map((id) => ({ id }));

      return Array.isArray(entry) ? ids : ids[0] ?? null;
    },
  });

/**
 * A stored section, with its references made current.
 *
 * Relations come back as the target's own fields, which is what the
 * relation input needs to label one it has not fetched itself. Files
 * come back whole, as the media input expects. Either one deleted since
 * the section was saved is left out.
 */
const toForm = (strapi: Core.Strapi, uid: string, data: Row) =>
  rebuild(strapi, uid, data, {
    relation: async (_componentUid, _name, attribute, entry) => {
      if (!attribute.target) {
        return [];
      }

      const targets = await Promise.all(
        asArray(entry)
          .map(documentIdOf)
          .filter((documentId): documentId is string => typeof documentId === "string")
          .map((documentId) =>
            strapi
              .documents(attribute.target as any)
              .findOne({ documentId } as any)
          )
      );

      return targets.filter(Boolean);
    },

    media: async (attribute, entry) => {
      const ids = asArray(entry)
        .map((file) => file?.id)
        .filter((id): id is number => typeof id === "number");

      const files = ids.length
        ? await strapi.db
            .query(FILE_UID)
            .findMany({ where: { id: { $in: ids } } })
        : [];

      const byId = new Map(files.map((file: Row) => [file.id, file]));
      const found = ids.map((id) => byId.get(id)).filter(Boolean);

      return attribute.multiple ? found : found[0] ?? null;
    },
  });

const authorOf = (ctx: any) => {
  const user = ctx.state?.user as
    | { firstname?: string; lastname?: string; email?: string }
    | undefined;

  const name = [user?.firstname, user?.lastname].filter(Boolean).join(" ");

  return name || user?.email || "";
};

const NAME_LIMIT = 120;

export const registerSavedComponentRoutes = (strapi: Core.Strapi) => {
  /**
   * Whether this person edits pages of any kind. Bubble roles hold the
   * update permission under a condition; asked without a particular
   * page, CASL answers yes if any rule grants it, which is the question
   * here.
   */
  const mayUse = (ctx: any) =>
    EDITABLE.some((uid) =>
      ctx.state?.userAbility?.can("plugin::content-manager.explorer.update", uid)
    );

  const refuse = (ctx: any) =>
    ctx.forbidden("Saved components are for people who can edit pages.");

  strapi.server.routes({
    type: "admin",
    prefix: "/saved-components",
    routes: [
      {
        method: "GET",
        path: "/",
        handler: async (ctx: any) => {
          if (!mayUse(ctx)) {
            return refuse(ctx);
          }

          // Without the content: the picker lists names, and fetches the
          // one chosen.
          const saved = await strapi.db.query(SAVED_UID).findMany({
            select: ["documentId", "name", "component", "author", "updatedAt"],
            orderBy: { name: "asc" },
          });

          ctx.body = { data: saved };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        method: "GET",
        path: "/:documentId",
        handler: async (ctx: any) => {
          if (!mayUse(ctx)) {
            return refuse(ctx);
          }

          const saved = await strapi.db.query(SAVED_UID).findOne({
            where: { documentId: ctx.params.documentId },
          });

          if (!saved) {
            return ctx.notFound("That saved component no longer exists.");
          }

          if (!strapi.components[saved.component as keyof typeof strapi.components]) {
            return ctx.badRequest(
              `"${saved.name}" is a kind of section this CMS no longer has.`
            );
          }

          ctx.body = {
            data: {
              documentId: saved.documentId,
              name: saved.name,
              component: saved.component,
              data: await toForm(strapi, saved.component, saved.data ?? {}),
            },
          };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
      {
        method: "POST",
        path: "/",
        handler: async (ctx: any) => {
          if (!mayUse(ctx)) {
            return refuse(ctx);
          }

          const { name: rawName, component, data } = ctx.request.body ?? {};
          const name = String(rawName ?? "").trim();

          if (!name) {
            return ctx.badRequest("Give it a name.");
          }

          if (name.length > NAME_LIMIT) {
            return ctx.badRequest(
              `Names can be up to ${NAME_LIMIT} characters long.`
            );
          }

          if (
            typeof component !== "string" ||
            !strapi.components[component as keyof typeof strapi.components]
          ) {
            return ctx.badRequest("That is not a kind of section this CMS has.");
          }

          if (!data || typeof data !== "object" || Array.isArray(data)) {
            return ctx.badRequest("There is no section to save.");
          }

          const taken = await strapi.db
            .query(SAVED_UID)
            .findOne({ where: { name } });

          if (taken) {
            return ctx.badRequest(
              `There is already a saved component called "${name}". Choose another name.`
            );
          }

          const saved = await strapi.documents(SAVED_UID).create({
            data: {
              name,
              component,
              data: await fromForm(strapi, component, data),
              author: authorOf(ctx),
            },
          } as any);

          ctx.body = {
            data: {
              documentId: (saved as Row).documentId,
              name,
              component,
            },
          };
        },
        config: { policies: ["admin::isAuthenticatedAdmin"] },
      },
    ],
  } as any);
};

export default registerSavedComponentRoutes;
