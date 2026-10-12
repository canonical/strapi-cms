import { generateNKeysBetween } from "fractional-indexing";

/**
 * Stored content, shaped the way the edit form holds it.
 *
 * What comes back from the API and what the form works with are not the
 * same thing. The form gives every item in a list an ordering key for
 * drag and drop, and holds a relation as the change it is about to make
 * — `{ connect, disconnect }` — rather than as the rows it points at.
 * Anything putting stored content into the form has to do that
 * conversion: adding a saved component, and reverting to an older
 * version.
 *
 * This mirrors what Strapi's own `transformDocument` does on load. It is
 * not exported by the content manager, so it is restated here, once, for
 * both callers.
 */

export type Attribute = {
  type?: string;
  component?: string;
  components?: string[];
  repeatable?: boolean;
};

export type ComponentSchema = {
  info?: { displayName?: string };
  attributes?: Record<string, Attribute>;
};

export type Row = Record<string, any>;

/** Keys that identify a row rather than describe the content. */
export const BOOKKEEPING = new Set([
  "id",
  "documentId",
  "__temp_key__",
  "__component",
]);

/** Ordering keys for a list the form has never seen. */
export const withTempKeys = (items: Row[]) => {
  if (items.length === 0) {
    return items;
  }

  const keys = generateNKeysBetween(null, null, items.length);

  return items.map((item, index) => ({ ...item, __temp_key__: keys[index] }));
};

/** A relation, as the form's own inputs hold a pending link. */
const asRelation = (entry: unknown) => {
  const targets = Array.isArray(entry)
    ? (entry as Row[])
    : entry && typeof entry === "object"
      ? [entry as Row]
      : [];

  return {
    connect: withTempKeys(
      targets.map((target) => ({
        ...target,
        apiData: {
          id: target.id,
          documentId: target.documentId,
          locale: target.locale ?? null,
          isTemporary: true,
        },
      }))
    ),
    disconnect: [],
  };
};

/**
 * One level of a stored component, converted.
 *
 * Empty values are left out, so an untouched optional field takes the
 * component's own default rather than being forced blank. That is
 * right for adding a component and wrong for reverting a document,
 * which is why `forDocument` below does not share this.
 */
const convert = (
  components: Record<string, ComponentSchema>,
  attributes: Record<string, Attribute>,
  row: Row
): Row => {
  const result: Row = {};

  for (const [name, attribute] of Object.entries(attributes)) {
    if (BOOKKEEPING.has(name)) {
      continue;
    }

    const entry = row?.[name];

    if (attribute.type === "relation") {
      if (entry === undefined) {
        continue;
      }

      result[name] = asRelation(entry);
      continue;
    }

    if (attribute.type === "dynamiczone") {
      if (entry === undefined) {
        continue;
      }

      result[name] = withTempKeys(
        (Array.isArray(entry) ? entry : []).map((item: Row) => ({
          ...forForm(components, String(item.__component), item),
          __component: item.__component,
        }))
      );
      continue;
    }

    if (entry === undefined || entry === null) {
      if (entry === null && attribute.type === "boolean") {
        result[name] = null;
      }

      continue;
    }

    if (attribute.type === "component" && attribute.component) {
      const component = attribute.component;

      result[name] = attribute.repeatable
        ? withTempKeys(
            (Array.isArray(entry) ? entry : []).map((item: Row) =>
              convert(components, components[component]?.attributes ?? {}, item)
            )
          )
        : convert(components, components[component]?.attributes ?? {}, entry);
      continue;
    }

    result[name] = entry;
  }

  return result;
};

/**
 * One stored component, shaped for the form.
 *
 * Empty values are left out, so an untouched optional field takes the
 * component's own default rather than being forced blank.
 */
export const forForm = (
  components: Record<string, ComponentSchema>,
  uid: string,
  row: Row
): Row => convert(components, components[uid]?.attributes ?? {}, row);

/**
 * Keys the form never holds: the row's identity and its timestamps.
 * Strapi's own transform drops these, so this does too.
 */
const META_FIELDS = new Set([
  "id",
  "documentId",
  "createdBy",
  "updatedBy",
  "publishedBy",
  "createdAt",
  "updatedAt",
  "publishedAt",
]);

/**
 * A whole stored document, shaped for the form — what reverting to an
 * older version puts on screen.
 *
 * This mirrors the content manager's own `transformDocument`, step for
 * step, because the form is built for exactly what that produces: drop
 * what the schema does not have, turn nulls into undefined (booleans
 * excepted), reduce every relation to an empty `{ connect, disconnect }`
 * and give every list its ordering keys. `transformDocument` is
 * internal to the content manager and not exported, so it is restated
 * rather than imported.
 *
 * Two details are worth keeping if anyone edits this:
 *
 * It walks the *document's* keys, not the schema's. A field the old
 * version has nothing for is left alone rather than set to empty —
 * which is what keeps a revert from wiping the fields that are not
 * content at all. The page's review state and its scheduled publish
 * time are not in a snapshot, and a revert must not clear them; that
 * is the same mistake, from the other side, as the snapshot carrying
 * them in the first place.
 *
 * And a relation becomes an empty delta rather than a pending connect.
 * The form holds a relation as the change it is about to make, and a
 * revert is not asking to relink anything.
 */
export const forDocument = (
  components: Record<string, ComponentSchema>,
  attributes: Record<string, Attribute>,
  document: Row
): Row => {
  const walk = (datum: Row, schema: Record<string, Attribute>): Row => {
    const result: Row = {};

    for (const [name, value] of Object.entries(datum ?? {})) {
      const attribute = schema[name];

      // `__component` and `__temp_key__` are the form's own, and pass
      // through untouched.
      if (BOOKKEEPING.has(name) && name !== "id" && name !== "documentId") {
        result[name] = value;
        continue;
      }

      // Not in the schema: either bookkeeping, or a field that has
      // since been removed from the content type.
      if (!attribute) {
        continue;
      }

      if (value === undefined) {
        result[name] = value;
        continue;
      }

      if (attribute.type === "relation") {
        result[name] = { connect: [], disconnect: [] };
        continue;
      }

      if (value === null) {
        result[name] = attribute.type === "boolean" ? null : undefined;
        continue;
      }

      if (attribute.type === "dynamiczone") {
        result[name] = withTempKeys(
          (Array.isArray(value) ? value : []).map((item: Row) =>
            walk(item, components[String(item.__component)]?.attributes ?? {})
          )
        );
        continue;
      }

      if (attribute.type === "component" && attribute.component) {
        const nested = components[attribute.component]?.attributes ?? {};

        result[name] = attribute.repeatable
          ? withTempKeys(
              (Array.isArray(value) ? value : []).map((item: Row) =>
                walk(item, nested)
              )
            )
          : walk(value as Row, nested);
        continue;
      }

      result[name] = value;
    }

    return result;
  };

  const top = Object.fromEntries(
    Object.entries(document ?? {}).filter(([key]) => !META_FIELDS.has(key))
  );

  return walk(top, attributes);
};
