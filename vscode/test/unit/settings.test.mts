import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { RULES } from "@birchseek/checks";
import { DESCRIPTION_FIELDS, TITLE_FIELDS } from "@birchseek/checks/markdown";
import { NOT_POSTS, POSTS } from "@birchseek/checks/post";

test("the settings have the rules and the defaults of the checks", () => {
  const { properties } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).contributes.configuration;
  assert.deepEqual(Object.keys(properties["birchseekSeo.rules"].properties), Object.keys(RULES));
  assert.deepEqual(properties["birchseekSeo.titleFields"].default, TITLE_FIELDS);
  assert.deepEqual(properties["birchseekSeo.descriptionFields"].default, DESCRIPTION_FIELDS);
  assert.deepEqual(properties["birchseekSeo.include"].default, POSTS);
  assert.deepEqual(properties["birchseekSeo.exclude"].default, NOT_POSTS);
});
