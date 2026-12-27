import type { Core } from "@strapi/strapi";

import type { ContentTypeInfo } from "../../shared/settings.ts";

interface RawAttribute {
  type: string;
  customField?: string;
  multiple?: boolean;
  component?: string;
  repeatable?: boolean;
  maxLength?: number;
}
export type Attributes = Record<string, RawAttribute>;

/** The collection types of the project, with what the settings need to know. */
export function listContentTypes(strapi: Core.Strapi): ContentTypeInfo[] {
  return Object.values(strapi.contentTypes)
    .filter((type) => type.kind === "collectionType" && type.uid.startsWith("api::"))
    .map((type) => {
      const attributes = type.attributes as unknown as Attributes;
      return {
        uid: type.uid,
        name: type.info.displayName ?? type.modelName,
        draftAndPublish: type.options?.draftAndPublish === true,
        attributes: Object.entries(attributes).map(([name, { type, customField, multiple }]) => ({
          name,
          type,
          customField,
          multiple,
        })),
        seo: seoAttribute(strapi, attributes),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The first attribute whose component has a meta title and a meta description. */
export function seoAttribute(strapi: Core.Strapi, attributes: Attributes): string | null {
  for (const [name, { type, component, repeatable }] of Object.entries(attributes)) {
    if (type !== "component" || repeatable || !component) continue;
    const parts = componentAttributes(strapi, component);
    if (parts.metaTitle && parts.metaDescription) return name;
  }
  return null;
}

export const componentAttributes = (strapi: Core.Strapi, uid: string): Attributes =>
  (strapi.components[uid as keyof typeof strapi.components]?.attributes ?? {}) as unknown as Attributes;
