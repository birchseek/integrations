import type { FieldPaths } from "@birchseek/sanity-plugin";

export const fields: FieldPaths = {
  title: "title",
  body: "body",
  slug: "slug",
  excerpt: "excerpt",
  cover: "mainImage",
  keyword: "keyword",
  tags: "tags",
  date: "publishedAt",
  metaTitle: "seo.title",
  metaDescription: "seo.description",
  schema: "structuredData",
};
