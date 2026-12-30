import type { ModelSettings, Part } from "./settings.ts";

/** The part of a DatoCMS field that the check needs. */
export interface Field {
  id: string;
  attributes: {
    api_key: string;
    label: string;
    field_type: string;
    localized: boolean;
    appearance: { editor: string };
  };
}

/** The field types that can hold each part. A `seo` field has a title and a description. */
export const PART_TYPES: Record<Part, readonly string[]> = {
  title: ["seo", "string"],
  description: ["seo", "text", "string"],
  body: ["structured_text", "text", "rich_text"],
  slug: ["slug"],
  keyword: ["string"],
};

const NAMES: Partial<Record<Part, RegExp>> = {
  title: /^(title|name|headline)$/,
  description: /^(meta_description|description|excerpt|summary|abstract)$/,
  body: /^(body|content|text|article)$/,
  keyword: /^(focus_)?(keyword|keyphrase)$/,
};

/** The fields that the model itself names for its title and its excerpt. */
export interface ModelHints {
  title?: string;
  description?: string;
}

export type FieldMap = Partial<Record<Part, Field>>;

export function mapFields(fields: Field[], settings: ModelSettings, hints: ModelHints = {}): FieldMap {
  const map: FieldMap = {};
  for (const part of Object.keys(PART_TYPES) as Part[]) {
    const field = chosen(fields, part, settings) ?? guess(fields, part, hints);
    if (field) map[part] = field;
  }
  return map;
}

/** A field that was deleted or changed its type counts as not chosen. */
const chosen = (fields: Field[], part: Part, settings: ModelSettings) =>
  candidates(fields, part).find(({ attributes }) => attributes.api_key === settings[part]);

export const candidates = (fields: Field[], part: Part): Field[] =>
  fields.filter(({ attributes }) => PART_TYPES[part].includes(attributes.field_type));

function guess(fields: Field[], part: Part, hints: ModelHints): Field | undefined {
  const options = candidates(fields, part);
  const hint = part === "title" || part === "description" ? hints[part] : undefined;
  const byName = options.find(({ attributes }) => NAMES[part]?.test(attributes.api_key));
  const first = (type: string) => options.find(({ attributes }) => attributes.field_type === type);
  switch (part) {
    case "title":
    case "description":
      return first("seo") ?? options.find(({ id }) => id === hint) ?? byName;
    case "body":
      return (
        byName ??
        first("structured_text") ??
        options.find(({ attributes }) => ["markdown", "wysiwyg"].includes(attributes.appearance.editor)) ??
        first("rich_text")
      );
    case "slug":
      return options[0];
    case "keyword":
      return byName;
  }
}
