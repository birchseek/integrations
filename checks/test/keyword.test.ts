import assert from "node:assert/strict";
import { test } from "node:test";

import { findKeyword } from "../src/keyword.ts";
import { parseMarkdown } from "../src/markdown.ts";

const places = (source: string, keyword: string, slug?: string) =>
  findKeyword(parseMarkdown(source), keyword, slug)
    .filter(({ found }) => found)
    .map(({ place }) => place);

test("the places of a keyword", () => {
  const source = "---\ntitle: Desks\ndescription: A standing desk.\n---\nStanding-desks are high.\n\n## A helpdesk\n";
  assert.deepEqual(places(source, "Standing desk", "standing-desk-guide"), ["description", "address", "opening"]);
  assert.deepEqual(places(source, "desk"), ["title", "description", "opening"]);
  assert.deepEqual(places("# Desks\n\nText.\n\n## The desk\n", "desk"), ["title", "heading"]);
  assert.deepEqual(places("# 如何选择升降桌\n", "升降桌"), ["title"]);
  assert.equal(findKeyword(parseMarkdown("Text."), "a").length, 4);
});
