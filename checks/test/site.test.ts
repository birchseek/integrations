import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { parseHtml } from "../src/html.ts";
import { matches } from "../src/glob.ts";
import { linkResolver } from "../src/site/links.ts";
import { renderLlmsTxt } from "../src/site/llms-txt.ts";
import { findPages, readPages } from "../src/site/pages.ts";
import { checkPages, checkSite } from "../src/site/report.ts";

const page = (path: string, html = "", hidden = false) => ({ path, hidden, document: parseHtml(html) });
const site = (pages: ReturnType<typeof page>[]) => ({ pages, url: undefined, exists: () => true });

test("globs", () => {
  assert.equal(matches("/tags/a/b/", ["/tags/**"]), true);
  assert.equal(matches("/tags/", ["/tags/**"]), true);
  assert.equal(matches("/tags/a/b", ["/tags/*"]), false);
  assert.equal(matches("/tags/a/", ["/tags/*"]), true);
  assert.equal(matches("/a.b", ["/a?b"]), false);
  assert.equal(matches("/en/blog/x", ["/**/blog/*"]), true);
  assert.equal(matches("/a", undefined), false);
  assert.equal(matches("/myblog/x", ["/**/blog/*"]), false);
  assert.equal(matches("/en/news/x.md", ["/**/{blog,news}/*.{md,mdx}"]), true);
  assert.equal(matches("/en/new/x.md", ["/**/{blog,news}/*.{md,mdx}"]), false);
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
  const exists = await linkResolver(folder, "/", (path) => path === "/app");
  for (const href of ["/a%20b/", "/a%20b", "../c", "/c?x=1", "/app/", "/old/1/x", "/docs/a/b", "/docs"]) {
    assert.equal(exists(href, "/x/"), true, href);
  }
  for (const href of ["/static", "c", "/old/1", "/%E0%A4%A", "/none"]) {
    assert.equal(exists(href, "/x/"), false, href);
  }
  assert.equal(exists("c", "/x"), true);
  const based = await linkResolver(folder, "/base/");
  assert.equal(based("/base/c", "/x/"), true);
  assert.equal(based("/base/none", "/x/"), false);
  assert.equal(based("/another-site", "/x/"), true);
});

test("redirects and hidden pages", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "pages-"));
  t.after(() => rm(folder, { recursive: true }));
  await Promise.all([
    writeFile(join(folder, "index.html"), "<title>Home</title>"),
    writeFile(join(folder, "r.html"), '<meta http-equiv="refresh" content="0;url=/">'),
    writeFile(join(folder, "n.html"), '<meta content="noindex, follow" name="robots">'),
    writeFile(join(folder, "404.html"), "<title>Not found</title>"),
    writeFile(join(folder, "google1.html"), "google-site-verification: google1.html"),
  ]);
  const pages = await readPages(folder, ["/", "/r/", "/n/", "/404/", "/gone/", "/google1.html", "/index.html"]);
  assert.deepEqual(pages.map(({ path, hidden }) => [path, hidden]), [
    ["/", false],
    ["/404/", true],
    ["/index.html", false],
    ["/n/", true],
  ]);
});

test("pages of a folder", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "find-"));
  t.after(() => rm(folder, { recursive: true }));
  for (const file of ["index.html", "a.html", "b/index.html", "b/c.html", "d.txt", "node_modules/e.html", ".git/f.html"]) {
    await mkdir(dirname(join(folder, file)), { recursive: true });
    await writeFile(join(folder, file), "");
  }
  assert.deepEqual(await findPages(folder), ["/", "/a.html", "/b/", "/b/c.html"]);
  assert.deepEqual(await findPages(folder, { cleanUrls: true }), ["/", "/a", "/b/", "/b/c"]);
});

test("figures count on articles only", () => {
  const html = "<main><p>The market grew 40% in 2025.</p></main>";
  const rules = { "title-missing": "off", "description-missing": "off", "h1-missing": "off" } as const;
  const run = (articles?: string[]) =>
    checkPages(site([page("/blog/a/", html)]), { rules, articles })[0]!.findings.length;
  assert.equal(run(), 0);
  assert.equal(run(["/blog/*"]), 1);
});

test("the build fails at the severity that is set", () => {
  const run = (options: object) => checkSite(site([page("/", "<title>A</title>")]), options, () => {});
  assert.throws(() => run({ failOn: "warning" }), /2 errors/);
  assert.doesNotThrow(() => run({}));
  const rules = { "description-missing": "warning", "h1-missing": "warning" };
  assert.doesNotThrow(() => run({ failOn: "error", rules }));
});

test("a wrong word in the options is an error", () => {
  const run = (options: object) => () => checkSite(site([]), options, () => {});
  assert.throws(run({ failOn: "errors" }), /`failOn` is "errors"/);
  assert.throws(run({ rules: { "title-wide": "off" } }), /There is no rule "title-wide"/);
  assert.throws(run({ rules: { "title-width": "warn" } }), /"title-width" is "warn"/);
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
