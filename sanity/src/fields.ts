/**
 * The path of the field for each part of an article. A dot goes into an object: `seo.title`. The
 * Studio plugin and the receiver take the same paths.
 */
export interface FieldPaths {
  title: string;
  /** Portable Text, or a text with Markdown. */
  body: string;
  /** A field of the type `slug`. */
  slug?: string;
  excerpt?: string;
  /** An image. */
  cover?: string;
  keyword?: string;
  /** A list of strings. */
  tags?: string;
  author?: string;
  /** A `datetime`. */
  date?: string;
  metaTitle?: string;
  metaDescription?: string;
  /** An image. */
  metaImage?: string;
  /** A `text` field for the structured data (JSON-LD). */
  schema?: string;
}

export type Part = keyof FieldPaths;

export function valueAt(document: Record<string, unknown> | null | undefined, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (value, name) => (typeof value === "object" && value !== null ? (value as Record<string, unknown>)[name] : undefined),
      document,
    );
}
