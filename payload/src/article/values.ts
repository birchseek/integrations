import type { Article } from "@birchseek/receiver";
import type { FlattenedField } from "payload";

import type { FieldFor, FieldPaths, Part } from "../options.ts";
import { toLexical, type Upload } from "./lexical.ts";

/** The parts that a person can change. An update leaves them as they are. */
const KEPT: readonly Part[] = ["slug", "author", "tags", "date"];

/** The values of an article by the path of their field. */
export function articleValues(
  article: Article,
  files: ReadonlyMap<string, Upload>,
  fields: FieldFor,
  paths: FieldPaths,
  isNew: boolean,
): [path: string, value: unknown][] {
  return (Object.entries(fields) as [Part, FlattenedField][])
    .filter(([part]) => isNew || !KEPT.includes(part))
    .map(([part, field]) => [paths[part]!, valueFor(part, field, article, files)] as [string, unknown])
    // An article without this part leaves the field as it is.
    .filter(([, value]) => value !== undefined);
}

function valueFor(part: Part, field: FlattenedField, article: Article, files: ReadonlyMap<string, Upload>): unknown {
  switch (part) {
    case "title":
      return article.title;
    case "body":
      return field.type === "richText"
        ? toLexical(article.html, { features: editorFeatures(field), uploadOf: (src) => files.get(src) })
        : article.markdown;
    case "slug":
      return article.slug;
    case "excerpt":
      return article.excerpt ?? article.meta.description ?? undefined;
    case "cover":
    case "metaImage":
      return uploadValue(field, files.get(article.featured_image?.url ?? ""));
    case "keyword":
      return article.keyword ?? undefined;
    case "tags":
      return field.type === "json" || ("hasMany" in field && field.hasMany) ? article.tags : article.tags.join(", ");
    case "author":
      return article.author;
    case "date":
      return article.published_at ?? `${article.publish_date}T00:00:00.000Z`;
    case "metaTitle":
      return article.meta.title;
    case "metaDescription":
      return article.meta.description ?? undefined;
    case "schema":
      return article.schema;
  }
}

function uploadValue(field: FlattenedField, file: Upload | undefined): unknown {
  if (!file || field.type !== "upload") return undefined;
  const value = Array.isArray(field.relationTo) ? { relationTo: file.relationTo, value: file.id } : file.id;
  return field.hasMany ? [value] : value;
}

/** The Lexical adapter keeps its features by their key. The type of the field does not know the adapter. */
export function editorFeatures(field: FlattenedField): ReadonlySet<string> {
  const editor = "editor" in field ? (field.editor as unknown) : undefined;
  const features = (editor as { editorConfig?: { resolvedFeatureMap?: unknown } } | undefined)?.editorConfig
    ?.resolvedFeatureMap;
  if (!(features instanceof Map)) {
    throw new Error(`BirchSeek: the field "${field.name}" does not use the Lexical editor (@payloadcms/richtext-lexical).`);
  }
  return new Set(features.keys() as Iterable<string>);
}

/** Puts a value at `meta.title` and keeps the other values of `meta`. */
export function setPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const names = path.split(".");
  const last = names.pop()!;
  let parent = target;
  for (const name of names) {
    const next = parent[name];
    parent = parent[name] = typeof next === "object" && next !== null ? { ...next } : {};
  }
  parent[last] = value;
}
