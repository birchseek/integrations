import { defineInterface } from "@directus/extensions-sdk";

import SeoCheck from "./seo-check.vue";
import { PREVIEW } from "./preview.ts";

/** One select with the text fields of the collection. */
const fieldOption = (field: string, name: string, collection: string | undefined) => ({
  field,
  name,
  type: "string" as const,
  meta: {
    width: "half" as const,
    interface: "system-field",
    options: { collectionName: collection, typeAllowList: ["string", "text"], allowNone: true },
  },
});

export default defineInterface({
  id: "birchseek-seo-check",
  name: "SEO check",
  icon: "search_check",
  description: "Lists what to fix in an article while you write it.",
  component: SeoCheck,
  types: ["alias"],
  localTypes: ["presentation"],
  group: "presentation",
  preview: PREVIEW,
  options: ({ collection }) => [
    fieldOption("titleField", "Title", collection),
    fieldOption("descriptionField", "Description", collection),
    fieldOption("slugField", "Slug", collection),
    fieldOption("keywordField", "Keyword", collection),
    fieldOption("textField", "Text", collection),
    {
      field: "textFormat",
      name: "Text format",
      type: "string",
      schema: { default_value: "auto" },
      meta: {
        width: "half",
        interface: "select-dropdown",
        options: {
          choices: [
            { text: "Automatic", value: "auto" },
            { text: "HTML", value: "html" },
            { text: "Markdown", value: "markdown" },
          ],
        },
      },
    },
    {
      field: "titleSuffix",
      name: "Title suffix",
      type: "string",
      meta: {
        width: "half",
        interface: "input",
        note: "Text that your site adds to each title. It counts toward the width.",
        options: { placeholder: " | Acme", trim: false },
      },
    },
    {
      field: "titleIsHeading",
      name: "Title as the main heading",
      type: "boolean",
      schema: { default_value: true },
      meta: {
        width: "half",
        interface: "boolean",
        note: "Turn this off when the text has its own h1.",
        options: { label: "The title is the h1" },
      },
    },
  ],
});
