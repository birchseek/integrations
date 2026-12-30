import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { toPortableText } from "../src/receiver/portable-text.ts";
import { readPortableText, toEntry } from "../src/studio/entry.ts";

const { article } = JSON.parse(readFileSync(new URL("../../fixtures/article.json", import.meta.url), "utf8"));
const imageOf = (_src: string, alt: string) => ({ _type: "image", asset: { _ref: "image-1" }, alt });

test("turns the sample article into blocks with unique, stable keys", () => {
  const blocks = toPortableText(article.html, { imageOf, tableType: "table" });
  assert.deepEqual(toPortableText(article.html, { imageOf, tableType: "table" }), blocks);
  assert.equal(new Set(blocks.map(({ _key }) => _key)).size, blocks.length);
  assert.equal(blocks.filter(({ _type }) => _type === "image").length, 1);
  assert.equal((blocks.find(({ _type }) => _type === "table")?.rows as unknown[]).length, 3);
  assert.deepEqual(blocks.filter(({ listItem }) => listItem).map(({ listItem }) => listItem), ["bullet", "bullet", "number"]);
});

test("uses only text blocks when the schema has nothing else", () => {
  const blocks = toPortableText(article.html);
  assert.deepEqual([...new Set(blocks.map(({ _type }) => _type))], ["block"]);
  assert.ok(JSON.stringify(blocks).includes("Import a file"));
});

test("one link that has two marks is one definition", () => {
  const [block] = toPortableText('<p><a href="/a">Read <b>this</b></a> now</p>');
  const [link] = block!.markDefs as { _key: string; href: string }[];
  assert.equal(link!.href, "/a");
  assert.deepEqual((block!.children as { text: string; marks: string[] }[]).map(({ text, marks }) => [text, marks]), [
    ["Read ", [link!._key]],
    ["this", ["strong", link!._key]],
    [" now", []],
  ]);
});

test("reads Portable Text for the checks", () => {
  const html = '<h2>Desks</h2><p>About 38% go back. <code>99%</code></p><p><a href="https://example.org">12% of rooms</a> are small.</p><img src="a" alt="A desk">';
  const body = readPortableText(toPortableText(html, { imageOf }), "alt");
  assert.deepEqual(body.headings, [{ level: 2, text: "Desks" }]);
  assert.deepEqual(body.images, [{ src: "no. 1 in the text", alt: "A desk" }]);
  assert.deepEqual(body.blocks.map(({ text, links }) => [text.trim(), links]), [
    ["About 38% go back.", []],
    ["12% of rooms are small.", ["https://example.org"]],
  ]);
  assert.equal(readPortableText(toPortableText(html, { imageOf }), "caption").images[0]?.alt, null);
});

test("a page without a meta title shows the title of the document", () => {
  const fields = { title: "title", body: "body", slug: "slug", metaTitle: "seo.title" };
  const document = { title: "Desk", seo: { title: "" }, slug: { current: "desk" } };
  assert.deepEqual(toEntry(document, { type: "post", fields }), {
    title: "Desk",
    description: undefined,
    slug: "desk",
    keyword: undefined,
    body: null,
  });
});
