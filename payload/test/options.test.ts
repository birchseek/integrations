import assert from "node:assert/strict";
import { test } from "node:test";

import type { FlattenedField } from "payload";

import { findFields, type BirchSeekOptions, type FieldPaths } from "../src/options.ts";

const collection = [
  { name: "title", type: "text" },
  { name: "content", type: "richText" },
  { name: "meta", type: "tab", flattenedFields: [{ name: "title", type: "text" }] },
  { name: "views", type: "number" },
] as unknown as FlattenedField[];
const find = (fields: Record<string, string>) =>
  findFields(collection, { collection: "posts", fields: fields as FieldPaths } as unknown as BirchSeekOptions);

test("finds a field in a group", () => {
  const found = find({ title: "title", body: "content", metaTitle: "meta.title" });
  assert.deepEqual(Object.values(found).map(({ type }) => type), ["text", "richText", "text"]);
});

test("names what is wrong with a path", () => {
  assert.throws(() => find({ title: "titel" }), /collection "posts" has no field "titel"\. Correct fields\.title/);
  assert.throws(() => find({ title: "title.deep" }), /no field "title\.deep"/);
  assert.throws(() => find({ title: "views" }), /has the type number\. fields\.title needs text or textarea/);
  assert.throws(() => find({ headline: "title" }), /"headline" is not a part of an article/);
});
