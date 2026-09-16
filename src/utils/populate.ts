/**
 * Builds a deep `populate` object from Strapi's own schema registry.
 *
 * `populate=*` only ever resolves one level, which is not enough for a page
 * whose content is a dynamic zone of components that themselves hold
 * components and media. Rather than hand-maintaining a populate tree that
 * silently rots every time a component gains a field, we walk the schemas.
 */
import type { Core } from "@strapi/strapi";

type Populate = Record<string, unknown>;

// Components cannot nest infinitely in Strapi, but a malformed schema could
// still cycle. Cap the walk and track the path we are on.
const MAX_DEPTH = 6;

const getComponentSchema = (strapi: Core.Strapi, uid: string): any =>
  (strapi.components as Record<string, any>)?.[uid];

const populateForAttributes = (
  strapi: Core.Strapi,
  attributes: Record<string, any>,
  depth: number,
  seen: Set<string>
): Populate => {
  const populate: Populate = {};

  for (const [name, attribute] of Object.entries(attributes ?? {})) {
    if (!attribute || typeof attribute !== "object") {
      continue;
    }

    if (attribute.type === "media") {
      populate[name] = true;
      continue;
    }

    if (attribute.type === "component") {
      const schema = getComponentSchema(strapi, attribute.component);

      if (!schema || depth >= MAX_DEPTH || seen.has(attribute.component)) {
        populate[name] = true;
        continue;
      }

      const nested = populateForAttributes(
        strapi,
        schema.attributes,
        depth + 1,
        new Set([...seen, attribute.component])
      );

      populate[name] = Object.keys(nested).length
        ? { populate: nested }
        : true;
      continue;
    }

    if (attribute.type === "dynamiczone") {
      const on: Populate = {};

      for (const componentUid of attribute.components ?? []) {
        const schema = getComponentSchema(strapi, componentUid);

        if (!schema || depth >= MAX_DEPTH) {
          on[componentUid] = { populate: "*" };
          continue;
        }

        on[componentUid] = {
          populate: populateForAttributes(
            strapi,
            schema.attributes,
            depth + 1,
            new Set([componentUid])
          ),
        };
      }

      populate[name] = { on };
    }
  }

  return populate;
};

export const deepPopulate = (strapi: Core.Strapi, uid: string): Populate => {
  const contentType = strapi.contentType(uid as any);

  if (!contentType) {
    return {};
  }

  return populateForAttributes(strapi, contentType.attributes, 0, new Set());
};

export default deepPopulate;
