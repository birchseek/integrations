import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { headerForGoogle } from "../src/checks/indexing.js";
import { brokenLinks, checkableLinks } from "../src/checks/links.js";
import { isKnown } from "../src/checks/languages.js";
import { CRAWLERS } from "../src/crawlers.js";
import { fit } from "../src/fit.js";
import { parseRobots, rulesFor, verdict } from "../src/robots.js";
import { countWords, displayWidth, listed } from "../src/words.js";

const cases = JSON.parse(await readFile(new URL("fixtures/robots-cases.json", import.meta.url), "utf8"));

for (const { name, robots, checks } of cases) {
  test(`robots.txt: ${name}`, () => {
    const groups = parseRobots(robots);
    for (const { agent, path, allowed, line } of checks) {
      const crawler = CRAWLERS.find((c) => c.token === agent) ?? { token: agent };
      const found = verdict(rulesFor(groups, crawler), path);
      assert.deepEqual({ allowed: found.allowed, line: found.rule?.line ?? null }, { allowed, line }, `${agent} ${path}`);
    }
  });
}

test("X-Robots-Tag rules for another crawler do not count", () => {
  assert.equal(headerForGoogle("otherbot: noindex, nofollow"), "");
  assert.equal(headerForGoogle("googlebot: noindex"), "noindex");
  assert.equal(headerForGoogle("noindex, max-snippet: 0"), "noindex, max-snippet: 0");
});

test("hreflang codes", () => {
  for (const code of ["en", "en-GB", "zh-Hant", "zh-Hant-TW", "es-419", "x-default", "X-Default"]) assert.ok(isKnown(code), code);
  for (const code of ["en-UK", "en_US", "english", "", "xx", "en-EU"]) assert.ok(!isKnown(code), code);
});

test("a long title is cut at a word, and a phone has two lines", () => {
  const measure = (/** @type {string} */ text) => text.length * 10;
  const surface = { font: "", width: 100, lines: 1 };
  assert.deepEqual(fit("one two", measure, surface), { width: 70, shown: "one two", cut: false });
  assert.deepEqual(fit("one two three four", measure, surface), { width: 180, shown: "one ...", cut: true });
  assert.equal(fit("one two three four", measure, { ...surface, lines: 2 }).cut, false);
  assert.equal(fit("a".repeat(30), measure, surface).shown, "aaaaaa ...");
});

test("words in scripts without spaces", () => {
  assert.equal(countWords("two words"), 2);
  assert.ok(countWords("日本語の文章です") > 2);
  assert.equal(displayWidth("日本a"), 5);
  assert.equal(listed(["a", "b", "c"]), "a, b and c");
});

test("the link check asks the same origin only and ignores refusals", () => {
  const link = (/** @type {string} */ url) => ({ url, text: "", internal: true, hidden: false, nofollow: false });
  const urls = ["https://a.com/x", "https://a.com/x", "https://b.com/", "https://www.a.com/", "https://a.com/cdn-cgi/l/email"];
  assert.deepEqual(checkableLinks(urls.map(link), new URL("https://a.com/")), ["https://a.com/x"]);
  const answers = [["/a", 200], ["/b", 403], ["/c", null], ["/d", 404], ["/e", 500]].map(([url, status]) => ({ url: String(url), status: /** @type {number | null} */ (status) }));
  assert.deepEqual(brokenLinks(answers)[0].items, ["404 /d", "500 /e"]);
});
