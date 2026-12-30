import assert from "node:assert/strict";
import { test } from "node:test";

import { emptyBody, readText, reportOn } from "./report.ts";

const rules = (entry: Parameters<typeof reportOn>[0]) => reportOn(entry).findings.map(({ rule }) => rule);

test("checks only the parts that have a field", () => {
  assert.deepEqual(rules({}), []);
  assert.deepEqual(rules({ title: "" }), ["title-missing"]);
  assert.deepEqual(rules({ title: null, description: null }), ["title-missing", "description-missing"]);
  assert.deepEqual(reportOn({ slug: "desk", keyword: "desk" }).facts, [{ label: "Keyword: slug", value: "Found" }]);
});

test("counts the title suffix", () => {
  const [plain, long] = ["", " | A shop for desks and chairs in the north"].map((titleSuffix) =>
    reportOn({ title: "How to choose a standing desk" }, { titleSuffix }),
  );
  assert.deepEqual(plain?.findings, []);
  assert.deepEqual(long?.findings.map(({ rule }) => rule), ["title-width"]);
});

test("a second h1 depends on the page", () => {
  const body = { ...emptyBody(), headings: [{ level: 1, text: "Desks" }] };
  assert.deepEqual(rules({ title: "Desks", body }), ["h1-multiple"]);
  assert.deepEqual(reportOn({ title: "Desks", body }, { titleIsHeading: false }).findings, []);
});

test("tells HTML from Markdown", () => {
  assert.equal(readText("<h2>One</h2>").headings[0]?.text, "One");
  assert.equal(readText("## Two").headings[0]?.text, "Two");
});
