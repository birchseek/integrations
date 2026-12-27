import type { Article } from "@birchseek/receiver";

import { bodyFormat, type Attribute, type Role } from "../../../shared/settings.ts";
import { toBlocks } from "../blocks.ts";

/** The parts that a person can change. An update leaves them as they are. */
export const KEPT: readonly Role[] = ["slug", "author", "tags", "date"];

export interface Media {
  id: number;
}

/** The value of a field for one part of an article. */
export function valueFor(
  role: Role,
  attribute: Attribute & { maxLength?: number },
  article: Article,
  files: ReadonlyMap<string, Media & Record<string, unknown>>,
): unknown {
  const text = (value: string | null | undefined) => (value ? clip(value, attribute.maxLength) : null);
  switch (role) {
    case "title":
      return text(article.title);
    case "slug":
      return article.slug;
    case "excerpt":
      return text(article.excerpt ?? article.meta.description);
    case "metaTitle":
      return text(article.meta.title);
    case "metaDescription":
      return text(article.meta.description);
    case "author":
      return text(article.author);
    case "tags":
      return attribute.type === "json" ? article.tags : text(article.tags.join(", "));
    case "date":
      return attribute.type === "date"
        ? article.publish_date
        : (article.published_at ?? `${article.publish_date}T00:00:00.000Z`);
    case "schema":
      return article.schema ?? null;
    case "cover":
      return files.get(article.featured_image?.url ?? "")?.id ?? null;
    case "body": {
      const format = bodyFormat(attribute);
      if (format === "html") return article.html;
      return format === "markdown" ? article.markdown : toBlocks(article.html, (url) => files.get(url));
    }
  }
}

/** Fills the fields that the SEO component of the project has. */
export function seoValues(
  attributes: Record<string, { type: string; maxLength?: number; multiple?: boolean }>,
  article: Article,
  files: ReadonlyMap<string, Media>,
): Record<string, unknown> {
  const cover = files.get(article.featured_image?.url ?? "")?.id;
  const values: Record<string, unknown> = {
    metaTitle: clip(article.meta.title, attributes.metaTitle?.maxLength),
    metaDescription: clip(article.meta.description ?? article.excerpt ?? "", attributes.metaDescription?.maxLength),
  };
  if (attributes.metaImage?.type === "media" && cover) {
    values.metaImage = attributes.metaImage.multiple ? [cover] : cover;
  }
  if (attributes.keywords && article.keyword) values.keywords = article.keyword;
  if (attributes.structuredData?.type === "json" && article.schema) values.structuredData = article.schema;
  return values;
}

/** Cuts a text at a word, because Strapi refuses a longer one. */
export function clip(text: string, max: number | undefined): string {
  if (!max || text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return (space > max / 2 ? cut.slice(0, space) : text.slice(0, max)).replace(/[\s,;:–—-]+$/, "");
}

/** Strapi's language for an article: the same, then the same without the region, then the default. */
export function matchLocale(wanted: string | null | undefined, codes: string[]): string | undefined {
  if (!wanted) return undefined;
  const [language] = wanted.toLowerCase().split("-");
  return (
    codes.find((code) => code.toLowerCase() === wanted.toLowerCase()) ??
    codes.find((code) => code.toLowerCase() === language) ??
    codes.find((code) => code.toLowerCase().split("-")[0] === language)
  );
}
