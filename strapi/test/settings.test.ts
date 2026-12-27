import assert from "node:assert/strict";
import { test } from "node:test";

import { clip, matchLocale, seoValues } from "../server/src/article/map.ts";
import { bodyFormat, DEFAULTS, problem, suggestFields, type ContentTypeInfo } from "../shared/settings.ts";
import { toDocument } from "../admin/src/document.ts";

const TYPE: ContentTypeInfo = {
  uid: "api::article.article",
  name: "Article",
  draftAndPublish: true,
  seo: null,
  attributes: [
    { name: "title", type: "string" },
    { name: "description", type: "text" },
    { name: "slug", type: "uid" },
    { name: "cover", type: "media", multiple: false },
    { name: "gallery", type: "media", multiple: true },
    { name: "blocks", type: "dynamiczone" },
    { name: "content", type: "richtext" },
    { name: "author", type: "relation" },
  ],
};

test("the fields are suggested by name and type", () => {
  assert.deepEqual(suggestFields(TYPE), {
    title: "title",
    body: "content",
    slug: "slug",
    excerpt: "description",
    cover: "cover",
  });
});

test("wrong settings", () => {
  const settings = { ...DEFAULTS, contentType: TYPE.uid, fields: suggestFields(TYPE) };
  const wrong = (part: object) => problem({ ...settings, ...part }, [TYPE]);
  assert.equal(wrong({}), null);
  assert.equal(wrong({ contentType: null, fields: {} }), null);
  assert.match(wrong({ contentType: "api::x.x" })!, /does not exist/);
  assert.match(wrong({ fields: { title: "title" } })!, /for the body/);
  assert.match(wrong({ fields: { ...settings.fields, cover: "gallery" } })!, /cannot take/);
  assert.match(wrong({ fields: { ...settings.fields, excerpt: "title" } })!, /two times/);
  assert.match(wrong({ urlTemplate: "/blog/{slug}" })!, /full address/);
});

test("the format of a body", () => {
  assert.equal(bodyFormat({ name: "a", type: "blocks" }), "blocks");
  assert.equal(bodyFormat({ name: "a", type: "richtext" }), "markdown");
  assert.equal(bodyFormat({ name: "a", type: "richtext", customField: "plugin::ckeditor5.CKEditor" }), "html");
});

test("texts are cut at a word", () => {
  assert.equal(clip("Oak desks, made", 60), "Oak desks, made");
  assert.equal(clip("Oak desks, made to order", 11), "Oak desks");
  assert.equal(clip("Oak desks", 9), "Oak desks");
  assert.equal(clip("abcdefghij", 4), "abcd");
});

test("the language", () => {
  assert.equal(matchLocale("en-US", ["fr", "en"]), "en");
  assert.equal(matchLocale("en-US", ["en-GB", "en-us"]), "en-us");
  assert.equal(matchLocale("en-US", ["de", "en-GB"]), "en-GB");
  assert.equal(matchLocale("pt-BR", ["en"]), undefined);
  assert.equal(matchLocale(null, ["en"]), undefined);
});

test("the SEO component gets only the fields that it has", () => {
  const article = { meta: { title: "T", description: null }, excerpt: "E", keyword: "k", schema: { a: 1 }, featured_image: { url: "u" } };
  const values = (attributes: object) => seoValues(attributes as never, article as never, new Map([["u", { id: 3 }]]));
  assert.deepEqual(values({ metaTitle: {}, metaDescription: {} }), { metaTitle: "T", metaDescription: "E" });
  assert.deepEqual(values({ metaImage: { type: "media" }, keywords: {}, structuredData: { type: "json" } }), {
    metaTitle: "T",
    metaDescription: "E",
    metaImage: 3,
    keywords: "k",
    structuredData: { a: 1 },
  });
});

test("an entry with blocks is read for the checks", () => {
  const document = toDocument(
    {
      title: "Desks",
      seo: { metaTitle: "Oak desks" },
      body: [
        { type: "heading", level: 3, children: [{ type: "text", text: "Size" }] },
        { type: "image", image: { url: "a.png" }, children: [] },
        { type: "list", children: [{ type: "list-item", children: [{ type: "text", text: "It is 1 m" }, { type: "link", url: "/a", children: [{ type: "text", text: "wide" }] }] }] },
      ],
    },
    { contentType: "x", fields: { title: "title", body: "body" }, seo: "seo", format: "blocks" },
  );
  assert.equal(document.title, "Oak desks");
  assert.deepEqual(document.headings, [{ level: 3, text: "Size" }]);
  assert.equal(document.images[0]!.alt, null);
  assert.deepEqual(document.blocks, [{ text: "It is 1 mwide", links: ["/a"] }]);
  assert.equal(document.titleIsHeading, true);
});
