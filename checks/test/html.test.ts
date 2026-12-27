import assert from "node:assert/strict";
import { test } from "node:test";

import { check } from "../src/index.ts";
import { parseHtml } from "../src/html.ts";

const PAGE = `<!doctype html><html><head><title>Oak &amp; desks</title>
<meta name="description" content="Short."><meta property="og:type" content="article"></head><body>
<nav><h3>Menu</h3><a href="/a">A</a> 40% of all people click here.</nav>
<main><header><h1>Oak <em>desks</em></h1></header>
<p>It grew <b>40%</b> in one&nbsp;year. See <a href="/size">size</a>.</p>
<ul><li>It grew 41% in <a href="https://example.org/">one year</a>.</li></ul>
<pre>It grew 42% in one year.</pre>
<svg><title>Icon</title></svg>
<h3 id="deep">Deep</h3><img src="a.png"><img src="b.png" alt=""><a href="#deep">d</a><a href="#no">n</a>
</main><footer><h4>Foot</h4></footer></body></html>`;

test("a page", () => {
  const document = parseHtml(PAGE);
  assert.equal(document.title, "Oak & desks");
  assert.equal(document.isArticle, true);
  assert.deepEqual(document.headings.map((h) => [h.level, h.text]), [
    [1, "Oak desks"],
    [3, "Deep"],
  ]);
  const findings = check(document, { exists: (href) => href !== "/a" });
  assert.deepEqual(findings.map((f) => [f.rule, PAGE.slice(f.at?.start, f.at?.end)]), [
    ["description-short", '<meta name="description" content="Short.">'],
    ["heading-order", '<h3 id="deep">'],
    ["image-alt", '<img src="a.png">'],
    ["link-broken", '<a href="/a">'],
    ["link-broken", '<a href="#no">'],
    ["figure-source", "It grew <b>40%</b> in one&nbsp;year."],
  ]);
});

test("a piece of HTML", () => {
  const document = parseHtml("<h2>Size</h2><p>It costs $40 a month.</p>");
  document.title = "Desks";
  document.titleIsHeading = true;
  document.description = "Measure the room first. Then compare the depth and the noise of the motor.";
  assert.deepEqual(check(document).map((f) => f.rule), ["figure-source"]);
  assert.equal(document.isArticle, false);
});

test("the title of a page is not its heading", () => {
  const document = parseHtml("<title>Desks</title><p>Text</p>");
  assert.deepEqual(check(document).map((f) => f.rule), ["description-missing", "h1-missing"]);
});

test("a heading with a hidden link", () => {
  const html = '<h2>Size<a href="#size">\u200b</a></h2><h2><a href="#x">\u200b</a></h2>';
  assert.deepEqual(parseHtml(html).headings.map(({ text }) => text), ["Size", ""]);
});
