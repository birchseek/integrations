import type { Article } from "@birchseek/receiver";
import type {
  CollectionSlug,
  DataFromCollectionSlug,
  FlattenedField,
  Payload,
  SanitizedCollectionConfig,
  UploadCollectionSlug,
} from "payload";

/** The parts of an article, and the field types that can take each one. */
const FIELD_TYPES = {
  title: ["text", "textarea"],
  body: ["richText", "textarea", "code"],
  slug: ["text"],
  excerpt: ["text", "textarea"],
  cover: ["upload"],
  keyword: ["text"],
  tags: ["text", "json"],
  author: ["text"],
  date: ["date"],
  metaTitle: ["text", "textarea"],
  metaDescription: ["text", "textarea"],
  metaImage: ["upload"],
  schema: ["json"],
} as const satisfies Record<string, FlattenedField["type"][]>;

export type Part = keyof typeof FIELD_TYPES;

/** The path of the field for each part. A dot goes into a group or a named tab: `meta.title`. */
export type FieldPaths = { title: string; body: string } & Partial<Record<Part, string>>;

export interface BirchSeekOptions<Slug extends CollectionSlug = CollectionSlug> {
  /** The collection of your articles. */
  collection: Slug;
  fields: FieldPaths;
  /** The signing secret of the Webhook connector. Without it the endpoint refuses each delivery. */
  secret?: string;
  /** The upload collection that gets the images. Without it images keep their BirchSeek address. */
  uploads?: UploadCollectionSlug;
  /** The field of the upload collection with the alt text. The default is `alt`. */
  altField?: string;
  /** Publishes a new entry at once. The default saves a draft. */
  publish?: boolean;
  /** The public address of an entry. */
  url?: (entry: DataFromCollectionSlug<Slug>) => string;
  /** Values for the other fields of a new entry, for example a category. */
  values?: (article: Article) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** `false` leaves out the SEO check. */
  seoCheck?: false | { titleSuffix?: string; titleIsHeading?: boolean };
  /** Turns the plugin off and keeps its database field. */
  disabled?: boolean;
}

export function collectionConfig(payload: Payload, slug: string): SanitizedCollectionConfig {
  const collection = (payload.collections as Payload["collections"] & Record<string, { config: SanitizedCollectionConfig }>)[slug];
  if (!collection) throw new Error(`BirchSeek: there is no collection "${slug}".`);
  return collection.config;
}

export type FieldFor = Partial<Record<Part, FlattenedField>>;

/** Finds the field of each part, and explains what is wrong with a path. */
export function findFields(fields: FlattenedField[], { collection, fields: paths }: BirchSeekOptions): FieldFor {
  const found: FieldFor = {};
  for (const [part, path] of Object.entries(paths) as [Part, string | undefined][]) {
    if (!path) continue;
    const types: readonly string[] | undefined = FIELD_TYPES[part];
    if (!types) throw new Error(`BirchSeek: "${part}" is not a part of an article. Use ${Object.keys(FIELD_TYPES).join(", ")}.`);
    const field = findField(fields, path.split("."));
    if (!field) throw new Error(`BirchSeek: the collection "${collection}" has no field "${path}". Correct fields.${part}.`);
    if (!types.includes(field.type)) {
      throw new Error(`BirchSeek: the field "${path}" has the type ${field.type}. fields.${part} needs ${types.join(" or ")}.`);
    }
    found[part] = field;
  }
  return found;
}

function findField(fields: FlattenedField[], [name, ...rest]: string[]): FlattenedField | undefined {
  const field = fields.find((candidate) => candidate.name === name);
  if (rest.length === 0 || !field) return field;
  return (field.type === "group" || field.type === "tab") && "flattenedFields" in field
    ? findField(field.flattenedFields, rest)
    : undefined;
}
