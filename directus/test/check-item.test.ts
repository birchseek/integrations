import assert from "node:assert/strict";
import { test } from "node:test";

import { checkItem, type CheckSettings } from "../src/check-item.ts";

const settings: CheckSettings = {
  titleField: "title",
  descriptionField: "summary",
  slugField: "slug",
  keywordField: "keyword",
  textField: "body",
};
const good = {
  title: "How to choose a desk",
  summary: "Measure the room first. Then compare the depth of the desk, its height and the noise of the motor.",
  slug: "choose-a-desk",
  keyword: "desk",
  body: "<p>A desk needs room.</p><h2>The depth of a desk</h2>",
};
const run = (changes: object, options: Partial<CheckSettings> = {}) =>
  checkItem({ ...good, ...changes }, { ...settings, ...options }).findings.map(({ rule }) => rule);

test("a good item", () => {
  const report = checkItem(good, settings);
  assert.deepEqual(report.findings, []);
  assert.deepEqual(report.title, { width: 197, limit: 600 });
  assert.equal(report.keyword.length, 5);
  assert.ok(report.keyword.every(({ found }) => found));
});

test("an empty item", () => {
  const report = checkItem({}, settings);
  assert.deepEqual(report.findings.map(({ rule }) => rule), ["title-missing", "description-missing"]);
  assert.equal(report.title, null);
  assert.deepEqual(report.keyword, []);
});

test("HTML and Markdown", () => {
  const html = '<p>The market grew 40% in 2025.</p><h4>Deep</h4><p><img src="/assets/a"></p>';
  assert.deepEqual(run({ body: html }), ["heading-order", "image-alt", "figure-source"]);
  const markdown = "The market grew 40% in 2025.\n\n#### Deep\n\n![](/assets/a)\n";
  assert.deepEqual(run({ body: markdown }), ["heading-order", "image-alt", "figure-source"]);
  assert.deepEqual(run({ body: `<div></div>\n\n${markdown}` }, { textFormat: "markdown" }), [
    "heading-order",
    "image-alt",
    "figure-source",
  ]);
});

test("the main heading", () => {
  assert.deepEqual(run({ body: "<h1>A desk</h1>" }), ["h1-multiple"]);
  assert.deepEqual(run({ body: "<h1>A desk</h1>" }, { titleIsHeading: false }), []);
  assert.deepEqual(run({}, { titleIsHeading: false }), ["h1-missing"]);
});

test("a field that is not selected is not checked", () => {
  assert.deepEqual(checkItem({}, { textField: "body" }).findings, []);
  assert.deepEqual(checkItem({}, { titleField: "title", titleIsHeading: false }).findings.length, 1);
  const { keyword, description } = checkItem(good, { titleField: "title", keywordField: "keyword" });
  assert.deepEqual(keyword.map(({ place }) => place), ["title"]);
  assert.equal(description, undefined);
});

test("the suffix counts toward the width", () => {
  assert.deepEqual(run({}, { titleSuffix: ` | ${"Northfield Desk ".repeat(4)}` }), ["title-width"]);
});
