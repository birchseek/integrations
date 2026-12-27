import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { RULES } from "@birchseek/checks";
import { DESCRIPTION_FIELDS, TITLE_FIELDS } from "@birchseek/checks/markdown";

import { checkPost, type PostOptions, type Problem } from "../../src/check-post.ts";
import { closestFile, fileExists } from "../../src/links.ts";

const folder = mkdtempSync(join(tmpdir(), "posts-"));
for (const file of ["other.mdx", "Photo One.png", "two.md", "two.mdx"]) writeFileSync(join(folder, file), "");
mkdirSync(join(folder, "guides"));
after(() => rmSync(folder, { recursive: true }));

const HEAD = `---
title: Standing desks for small rooms
description: Desks that fit a small room and rise in ten seconds. Free returns for 100 days.
---
`;
const run = (body: string, options: Partial<PostOptions> = {}, mdx = false) =>
  checkPost({ source: HEAD + body, mdx, folder }, { read: {}, check: {}, ...options });
const rules = (problems: Problem[]) => problems.map((problem) => problem.rule);
const fixed = (body: string, options?: Partial<PostOptions>) => {
  const source = HEAD + body;
  const fix = run(body, options).find((problem) => problem.fix)?.fix;
  return fix ? (source.slice(0, fix.at.start) + fix.text + source.slice(fix.at.end)).slice(HEAD.length) : null;
};

test("a good post has no problem", () => {
  assert.deepEqual(run("## Sizes\n\nText with [a link](./other.mdx#top) and ![a desk](<./Photo One.png>).\n"), []);
});

test("alt texts", () => {
  assert.deepEqual(rules(run("![](https://a.example/x.png)")), ["image-alt"]);
  assert.deepEqual(rules(run('<img src="https://a.example/x.png">')), ["image-alt"]);
  assert.deepEqual(rules(run('<img src="https://a.example/x.png" alt="">')), []);
  assert.deepEqual(run("![](https://a.example/x.png)", { check: { rules: { "image-alt": "off" } } }), []);
});

test("links and images to files", () => {
  assert.deepEqual(rules(run("[a](./gone.md) ![b](gone.png) [c](/blog/) [d](../next-post/) [e](guides/) [f](page.html)")), ["link-broken", "link-broken"]);
  assert.equal(checkPost({ source: `${HEAD}[a](./gone.md)`, mdx: false, folder: null }, { read: {}, check: {} }).length, 0);
  assert.equal(fileExists(folder, "Photo%20One.png?raw=1"), true);
  assert.equal(fileExists(folder, "./v1.2"), undefined);
  assert.equal(fileExists(folder, "mailto:a@b.example"), undefined);
});

test("a link has a fix when one file can be meant", () => {
  assert.equal(closestFile(folder, "./other.md#sizes"), "./other.mdx#sizes");
  assert.equal(closestFile(folder, "./two.markdown"), null);
  assert.equal(closestFile(folder, "no/such/folder.md"), null);
  assert.equal(fixed("See [other.md](./other.md)."), "See [other.md](./other.mdx).");
  assert.equal(fixed("## The Sizes\n\n[a](#The-Sizes)"), "## The Sizes\n\n[a](#the-sizes)");
});

test("headings have a fix", () => {
  assert.equal(fixed("## A\n\n#### B\n"), "## A\n\n### B\n");
  assert.equal(fixed("### A\n"), "## A\n");
  assert.equal(fixed("# A\n\n# B\n"), "# A\n\n## B\n");
  assert.equal(fixed("# A\n", { read: { titleIsHeading: true } }), "## A\n");
  assert.equal(fixed("##\n\ntext"), "\n\ntext");
  assert.equal(fixed("A\n===\n\nB\n===\n"), null);
});

test("figures and front matter", () => {
  assert.deepEqual(rules(run("About 40% of desks are too high for the person who uses them.")), ["figure-source"]);
  assert.deepEqual(rules(run("[A study](https://a.example/) found that 40% of desks are too high.")), []);
  const problems = checkPost({ source: "---\nheadline: x\n---\n## A", mdx: false, folder }, { read: {}, check: {} });
  assert.deepEqual(rules(problems), ["title-missing", "description-missing", "h1-missing"]);
  assert.deepEqual(rules(run("", { read: { titleFields: ["headline"] } })), ["title-missing", "h1-missing"]);
});

test("MDX", () => {
  assert.deepEqual(run('import A from "./a.png";\n\n<Image src={A} alt="A desk" />\n\n{/* 40% of all of them */}\n', {}, true), []);
});

test("the settings name the rules and fields of the checks", () => {
  const { properties } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).contributes.configuration;
  assert.deepEqual(Object.keys(properties["birchseekSeo.rules"].properties), Object.keys(RULES));
  assert.deepEqual(properties["birchseekSeo.titleFields"].default, TITLE_FIELDS);
  assert.deepEqual(properties["birchseekSeo.descriptionFields"].default, DESCRIPTION_FIELDS);
});
