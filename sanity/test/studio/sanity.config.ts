import { seoCheck } from "@birchseek/sanity-plugin";
import { defineArrayMember, defineConfig, defineField, defineType } from "sanity";
import { structureTool } from "sanity/structure";

import { fields } from "./fields.ts";

const alt = defineField({ name: "alt", type: "string" });
const post = defineType({
  name: "post",
  type: "document",
  fields: [
    defineField({ name: "title", type: "string" }),
    defineField({ name: "slug", type: "slug" }),
    defineField({ name: "excerpt", type: "text" }),
    defineField({ name: "keyword", type: "string" }),
    defineField({ name: "seo", type: "object", fields: [defineField({ name: "title", type: "string" }), defineField({ name: "description", type: "text" })] }),
    defineField({ name: "body", type: "array", of: [defineArrayMember({ type: "block" }), defineArrayMember({ type: "image", fields: [alt] })] }),
    defineField({ name: "mainImage", type: "image", fields: [alt] }),
    defineField({ name: "tags", type: "array", of: [{ type: "string" }] }),
    defineField({ name: "publishedAt", type: "datetime" }),
    defineField({ name: "note", type: "string" }),
    defineField({ name: "structuredData", type: "text" }),
  ],
});

export default defineConfig({
  projectId: process.env.SANITY_STUDIO_PROJECT!,
  dataset: "production",
  // The test signs in with an API token.
  auth: { loginMethod: "token", redirectOnSingle: false, mode: "replace", providers: [] },
  plugins: [structureTool(), seoCheck({ documents: [{ type: "post", fields }] })],
  schema: { types: [post] },
});
