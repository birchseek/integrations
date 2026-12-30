import type { CollectionSlug, Plugin } from "payload";

import { endpoints } from "./endpoint.ts";
import { checkField, idField } from "./fields.ts";
import { collectionConfig, findFields, type BirchSeekOptions } from "./options.ts";

export type { BirchSeekOptions, FieldPaths } from "./options.ts";

/** Adds the SEO check to the edit view of a collection, and the endpoint that receives articles. */
export const birchseek =
  <Slug extends CollectionSlug>(given: BirchSeekOptions<Slug>): Plugin =>
  (config) => {
    const options = given as unknown as BirchSeekOptions;
    const { collection: slug, uploads, disabled } = options;
    const collections = config.collections ?? [];
    if (!collections.some((collection) => collection.slug === slug)) {
      throw new Error(`BirchSeek: there is no collection "${slug}". Correct the option "collection".`);
    }
    if (uploads && !collections.some((collection) => collection.slug === uploads && collection.upload)) {
      throw new Error(`BirchSeek: "${uploads}" is not an upload collection. Correct the option "uploads".`);
    }
    const added = [idField, ...(disabled || options.seoCheck === false ? [] : [checkField(options)])];
    const withFields = collections.map((collection) =>
      collection.slug === slug ? { ...collection, fields: [...collection.fields, ...added] } : collection,
    );
    if (disabled) return { ...config, collections: withFields };
    return {
      ...config,
      collections: withFields,
      endpoints: [...(config.endpoints ?? []), ...endpoints(options)],
      onInit: async (payload) => {
        await config.onInit?.(payload);
        // The fields are known only now, because another plugin can add some of them.
        findFields(collectionConfig(payload, slug).flattenedFields, options);
      },
    };
  };
