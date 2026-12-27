import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { parseHtml } from "@birchseek/checks/html";

import { matches } from "../src/build/glob.ts";
import { linkResolver } from "../src/build/links.ts";
import { renderLlmsTxt } from "../src/build/llms-txt.ts";
import { readPages } from "../src/build/pages.ts";
import { checkPages, report } from "../src/build/report.ts";

const page = (path: string, html = "", hidden = false) => ({ path, hidden, document: parseHtml(html) });

test("globs", () => {
  assert.equal(matches("/tags/a/b/", ["/tags/**"]), true);
  assert.equal(matches("/tags/", ["/tags/**"]), true);
  assert.equal(matches("/tags/a/b", ["/tags/*"]), false);
  assert.equal(matches("/tags/a/", ["/tags/*"]), true);
  assert.equal(matches("/a.b", ["/a?b"]), false);
  assert.equal(matches("/en/blog/x", ["/**/blog/*"]), true);
  assert.equal(matches("/a", undefined), false);
});

test("links", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "links-"));
  t.after(() => rm(folder, { recursive: true }));
  await mkdir(join(folder, "a b"));
  await Promise.all([
    writeFile(join(folder, "a b/index.html"), ""),
    writeFile(join(folder, "c.html"), ""),
    writeFile(join(folder, "_redirects"), "# note\n/old/:id/x /c\n/docs/* https://docs.example.com/:splat\n"),
  ]);
  const route = (patternRegex: RegExp, isPrerendered: boolean) =>
    ({ patternRegex, isPrerendered, type: "page" }) as never;
  const config = (format: string) => ({ base: "/", build: { format } }) as never;
  const exists = await linkResolver(folder, config("directory"), [
    route(/^\/app$/, false),
    route(/^\/static$/, true),
  ]);
  for (const href of ["/a%20b/", "/a%20b", "../c", "/c?x=1", "/app/", "/old/1/x", "/docs/a/b", "/docs"]) {
    assert.equal(exists(href, "/x/"), true, href);
  }
  for (const href of ["/static", "c", "/old/1", "/%E0%A4%A", "/none"]) {
    assert.equal(exists(href, "/x/"), false, href);
  }
  // In this format the page is `/x.html`, so a relative link starts from its folder.
  assert.equal((await linkResolver(folder, config("file"), []))("c", "/x/"), true);
});

test("redirects and hidden pages", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "pages-"));
  t.after(() => rm(folder, { recursive: true }));
  await Promise.all([
    writeFile(join(folder, "index.html"), "<title>Home</title>"),
    writeFile(join(folder, "r.html"), '<meta http-equiv="refresh" content="0;url=/">'),
    writeFile(join(folder, "n.html"), '<meta content="noindex, follow" name="robots">'),
    writeFile(join(folder, "404.html"), ""),
  ]);
  const pages = await readPages(folder, ["", "r/", "n/", "404/", "gone/"].map((pathname) => ({ pathname })));
  assert.deepEqual(pages.map(({ path, hidden }) => [path, hidden]), [
    ["/", false],
    ["/404/", true],
    ["/n/", true],
  ]);
});

test("figures count on articles only", () => {
  const html = "<main><p>The market grew 40% in 2025.</p></main>";
  const rules = { "title-missing": "off", "description-missing": "off", "h1-missing": "off" } as const;
  const run = (articles?: string[]) =>
    checkPages([page("/blog/a/", html)], undefined, () => true, { rules, articles })[0]!.findings.length;
  assert.equal(run(), 0);
  assert.equal(run(["/blog/*"]), 1);
});

test("the build fails at the severity that is set", () => {
  const results = checkPages([page("/", "<title>A</title>")], undefined, () => true, {});
  const logger = { info() {} };
  assert.throws(() => report(results, { failOn: "warning" }, logger), /2 errors/);
  assert.doesNotThrow(() => report(results, {}, logger));
  const quiet = results.map((result) => ({
    ...result,
    findings: result.findings.map((finding) => ({ ...finding, severity: "warning" as const })),
  }));
  assert.doesNotThrow(() => report(quiet, { failOn: "error" }, logger));
});

test("llms.txt", () => {
  const pages = [
    page("/", "<title>Acme | Home</title><h1>Acme</h1>"),
    page("/a/", "<title>A [1]</title><meta name=description content='Two\n lines'>"),
    page("/hidden/", "", true),
    page("/tags/x/", ""),
  ];
  assert.equal(
    renderLlmsTxt(pages, new URL("https://example.com/base/"), { description: "We make desks.", exclude: ["/tags/**"] }),
    "# Acme\n\n> We make desks.\n\n## Pages\n\n- [A \\[1\\]](https://example.com/base/a/): Two lines\n",
  );
  assert.equal(renderLlmsTxt([], new URL("https://example.com/"), {}), null);
});
