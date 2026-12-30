import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { toLexical, type LexicalNode } from "../src/article/lexical.ts";
import { setPath } from "../src/article/values.ts";
import { matchLocale } from "../src/article/locale.ts";
import { readState, toEntry, uploadsIn } from "../src/check/entry.ts";

const { article } = JSON.parse(readFileSync(new URL("../../fixtures/article.json", import.meta.url), "utf8"));
const ALL = new Set([
  ...["bold", "italic", "strikethrough", "underline", "inlineCode", "heading", "blockquote", "orderedList"],
  ...["unorderedList", "experimental_table", "upload", "link", "horizontalRule"],
]);
const uploadOf = () => ({ relationTo: "media", id: 7 });
const types = ({ root }: { root: LexicalNode }) => root.children!.map(({ type }) => type);

test("uses each feature that the editor has", () => {
  const state = toLexical(article.html, { features: ALL, uploadOf });
  assert.deepEqual(types(state), [
    ...["heading", "paragraph", "heading", "paragraph", "upload", "table", "quote", "list", "heading", "paragraph"],
    ...["heading", "list"],
  ]);
  assert.deepEqual(uploadsIn(state), [{ relationTo: "media", id: "7" }]);
});

test("writes only paragraphs for an editor with no features", () => {
  const state = toLexical(article.html, { features: new Set(), uploadOf });
  assert.deepEqual([...new Set(types(state))], ["paragraph"]);
  assert.ok(JSON.stringify(state).includes("Import a file"));
});

test("puts an inner list in an item of its own", () => {
  const { root } = toLexical("<ul><li>One<ul><li>Deep</li></ul></li><li>Two</li></ul>", { features: ALL, uploadOf });
  const items = root.children![0]!.children!;
  assert.deepEqual(
    items.map(({ value, children }) => [value, children![0]!.type]),
    [[1, "text"], [2, "list"], [2, "text"]],
  );
});

test("reads a stored text for the checks", () => {
  const html = '<h1>Desk</h1><p>About 38% of desks go back. <code>99%</code></p><p><a href="https://example.org">12% of rooms</a> are small.</p><p><img src="a"></p>';
  const state = toLexical(html, { features: ALL, uploadOf });
  const body = readState(state, () => ({ name: "desk.webp", alt: "" }));
  assert.deepEqual(body.headings, [{ level: 1, text: "Desk" }]);
  assert.deepEqual(body.images, [{ src: "desk.webp", alt: null }]);
  assert.deepEqual(body.blocks.map(({ text, links }) => [text.trim(), links]), [
    ["About 38% of desks go back.", []],
    ["12% of rooms are small.", ["https://example.org"]],
  ]);
  assert.deepEqual(readState(state, () => undefined).images, []);
});

test("a page without a meta title shows the title of the entry", () => {
  const paths = { title: "title", body: "content", metaTitle: "meta.title" };
  const entry = toEntry((path) => ({ title: "Desk", "meta.title": " " })[path], paths, () => undefined);
  assert.deepEqual(entry, { title: "Desk", description: undefined, slug: undefined, keyword: undefined, body: null });
});

test("a path keeps the other values of its group", () => {
  const meta = { note: "Keep" };
  const data: Record<string, unknown> = { meta };
  setPath(data, "meta.title", "Desk");
  assert.deepEqual(data, { meta: { note: "Keep", title: "Desk" } });
  assert.deepEqual(meta, { note: "Keep" });
});

test("finds the locale of an article", () => {
  const localization = { localeCodes: ["en", "de-AT"] };
  assert.deepEqual(matchLocale("en-US", localization), { locale: "en" });
  assert.deepEqual(matchLocale("de-DE", localization), { locale: "de-AT" });
  assert.deepEqual(matchLocale("fr", localization), {});
  assert.deepEqual(matchLocale("en", false), {});
});
