import assert from "node:assert/strict";
import { test } from "node:test";

import { idsIn, readBody, type Project } from "../src/body.ts";
import { toEntry } from "../src/entry.ts";
import { mapFields, type Field } from "../src/fields.ts";
import { readSettings } from "../src/settings.ts";

const field = (api_key: string, field_type: string, rest: Partial<Field["attributes"]> = {}): Field => ({
  id: api_key,
  attributes: { api_key, field_type, label: api_key, localized: false, appearance: { editor: "" }, ...rest },
});
const names = (map: ReturnType<typeof mapFields>) =>
  Object.fromEntries(Object.entries(map).map(([part, { attributes }]) => [part, attributes.api_key]));
const project: Project = {
  blockFields: (id) => (id === "figure" ? [field("caption", "string"), field("image", "file"), field("note", "text")] : undefined),
  asset: (id) => ({ known: { filename: "desk.png", alt: "A desk" }, empty: { filename: "room.png", alt: null } })[id],
};

test("finds the fields of a model", () => {
  const fields = [field("name", "string"), field("intro", "text"), field("content", "structured_text"), field("slug", "slug"), field("seo", "seo")];
  assert.deepEqual(names(mapFields(fields, {})), { title: "seo", description: "seo", body: "content", slug: "slug" });
  assert.deepEqual(names(mapFields(fields.slice(0, 4), {}, { description: "intro" })), {
    title: "name",
    description: "intro",
    body: "content",
    slug: "slug",
  });
  assert.equal(mapFields(fields, { body: "intro" }).body?.id, "intro");
  assert.equal(mapFields(fields, { body: "deleted" }).body?.id, "content");
});

test("reads a Structured Text with its blocks", () => {
  const value = [
    { type: "heading", level: 2, children: [{ text: "Desks" }] },
    { type: "paragraph", children: [{ text: "About 38% go back. " }, { text: "99%", code: true }] },
    {
      type: "list",
      style: "bulleted",
      children: [{ type: "listItem", children: [{ type: "paragraph", children: [{ type: "link", url: "https://example.org", children: [{ text: "12% of rooms" }] }] }] }],
    },
    { type: "code", language: "js", code: "1", children: [{ text: "" }] },
    { type: "block", blockModelId: "figure", image: { upload_id: "empty", alt: null }, note: "## Inner", children: [{ text: "" }] },
  ];
  const body = readBody(value, "structured_text", project);
  assert.deepEqual(body.headings.map(({ level, text }) => [level, text]), [[2, "Desks"], [2, "Inner"]]);
  assert.deepEqual(body.images, [{ src: "room.png", alt: null }]);
  assert.deepEqual(body.blocks.map(({ text, links }) => [text.trim(), links]), [
    ["About 38% go back.", []],
    ["12% of rooms", ["https://example.org"]],
  ]);
  assert.deepEqual(idsIn(value), { uploads: ["empty"], blockModels: ["figure"] });
});

test("an asset shows its default alt text, and one that is not loaded is left out", () => {
  const images = (id: string, alt: string | null) =>
    readBody([{ itemTypeId: "figure", image: { upload_id: id, alt } }], "rich_text", project).images;
  assert.deepEqual(images("known", null), [{ src: "desk.png", alt: "A desk" }]);
  assert.deepEqual(images("empty", "Own text"), [{ src: "room.png", alt: "Own text" }]);
  assert.deepEqual(images("unknown", null), []);
});

test("an empty SEO field shows the fallback of the model, in the open language", () => {
  const title = field("name", "string", { localized: true });
  const seo = field("seo", "seo", { localized: true });
  const values = { name: { en: "Desk", de: "Tisch" }, seo: { en: { title: "How to choose a desk" }, de: null } };
  const entry = (locale: string) => toEntry(values, locale, { title: seo, description: seo }, { title }, project);
  assert.deepEqual([entry("en").title, entry("de").title, entry("de").description], ["How to choose a desk", "Tisch", null]);
});

test("reads settings of an earlier version and wrong ones", () => {
  assert.deepEqual(readSettings(null), { titleSuffix: "", titleIsHeading: true, models: {} });
  assert.deepEqual(readSettings({ titleSuffix: 4, titleIsHeading: false, models: { a: { body: "text", slug: 1, hidden: true }, b: null } }), {
    titleSuffix: "",
    titleIsHeading: false,
    models: { a: { body: "text", hidden: true } },
  });
});
