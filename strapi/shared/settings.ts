/** What the server and the admin panel both know about the settings. */

export interface Attribute {
  name: string;
  type: string;
  customField?: string;
  multiple?: boolean;
}

/** The parts of an article, and the field types that can take each one. The first name that a content type has is preselected. */
export const ROLES = {
  title: { label: "Title", types: ["string", "text"], names: ["title", "name", "headline"] },
  body: { label: "Body", types: ["blocks", "richtext", "text"], names: ["body", "content", "blocks", "article", "text"] },
  slug: { label: "Slug", types: ["uid", "string"], names: ["slug"] },
  excerpt: { label: "Excerpt", types: ["string", "text"], names: ["excerpt", "description", "summary"] },
  cover: { label: "Cover image", types: ["media"], names: ["cover", "image", "featuredImage", "thumbnail"] },
  tags: { label: "Tags", types: ["string", "text", "json"], names: ["tags", "keywords"] },
  author: { label: "Author", types: ["string"], names: ["author", "byline"] },
  date: { label: "Publish date", types: ["date", "datetime"], names: ["publishDate", "date", "publishedDate"] },
  metaTitle: { label: "Meta title", types: ["string", "text"], names: ["metaTitle", "seoTitle"] },
  metaDescription: { label: "Meta description", types: ["string", "text"], names: ["metaDescription", "seoDescription"] },
  schema: { label: "Structured data", types: ["json"], names: ["schema", "structuredData", "jsonLd"] },
} as const satisfies Record<string, { label: string; types: string[]; names: string[] }>;

export type Role = keyof typeof ROLES;
export const ROLE_NAMES = Object.keys(ROLES) as Role[];

export interface Settings {
  /** The uid of the collection type that gets the articles. */
  contentType: string | null;
  fields: Partial<Record<Role, string>>;
  /** Publishes a new entry at once. */
  publish: boolean;
  /** The public address of an entry, with `{slug}`. */
  urlTemplate: string;
}

export const DEFAULTS: Settings = { contentType: null, fields: {}, publish: false, urlTemplate: "" };

export interface ContentTypeInfo {
  uid: string;
  name: string;
  draftAndPublish: boolean;
  attributes: Attribute[];
  /** The attribute with the SEO component, when there is one. */
  seo: string | null;
}

export interface LastDelivery {
  at: string;
  title: string;
  result: string;
}

/** The answer of the settings route. The secret itself never leaves the server. */
export interface SettingsView {
  settings: Settings;
  hasSecret: boolean;
  endpoint: string;
  contentTypes: ContentTypeInfo[];
  lastDelivery: LastDelivery | null;
}

export type BodyFormat = "blocks" | "markdown" | "html";

export function bodyFormat({ type, customField }: Attribute): BodyFormat {
  if (type === "blocks") return "blocks";
  // Editors that come as a custom field store HTML.
  return customField && !/markdown/i.test(customField) ? "html" : "markdown";
}

export const fits = (role: Role, { type, multiple }: Attribute) =>
  (ROLES[role].types as readonly string[]).includes(type) && !multiple;

export function suggestFields({ attributes }: ContentTypeInfo): Settings["fields"] {
  const fields: Settings["fields"] = {};
  for (const role of ROLE_NAMES) {
    const match = (ROLES[role].names as readonly string[])
      .map((name) => attributes.find((attribute) => attribute.name === name && fits(role, attribute)))
      .find((attribute) => attribute !== undefined);
    if (match) fields[role] = match.name;
  }
  return fields;
}

/** Returns what is wrong with the settings, or `null`. */
export function problem(settings: Settings, contentTypes: ContentTypeInfo[]): string | null {
  if (settings.urlTemplate && !/^https?:\/\/[^\s/]+\/\S*$/.test(settings.urlTemplate)) {
    return "The public address must be a full address, for example https://example.com/blog/{slug}.";
  }
  if (settings.contentType === null) return null;
  const contentType = contentTypes.find(({ uid }) => uid === settings.contentType);
  if (!contentType) return "This content type does not exist.";
  if (!settings.fields.title || !settings.fields.body) return "Choose a field for the title and for the body.";
  const used = new Set<string>();
  for (const role of ROLE_NAMES) {
    const name = settings.fields[role];
    if (name === undefined) continue;
    const attribute = contentType.attributes.find((a) => a.name === name);
    if (!attribute || !fits(role, attribute)) return `The field "${name}" cannot take: ${ROLES[role].label}.`;
    if (used.has(name)) return `The field "${name}" is used two times.`;
    used.add(name);
  }
  return null;
}
