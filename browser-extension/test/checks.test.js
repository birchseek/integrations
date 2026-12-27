/** The checks on whole pages, in a real browser, because they use its HTML parser. */
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { serve } from "./server.js";

const src = new URL("../src/", import.meta.url);
/** @type {import("playwright").Browser} */
let browser;
/** @type {import("playwright").Page} */
let page;
/** @type {Awaited<ReturnType<typeof serve>>} */
let server;

before(async () => {
  /** @type {Parameters<typeof serve>[0]} */
  const routes = { "/": "<!doctype html>" };
  for (const file of await readdir(src, { recursive: true })) {
    if (file.endsWith(".js")) {
      routes[`/${file}`] = { headers: { "content-type": "text/javascript" }, body: await readFile(new URL(file, src), "utf8") };
    }
  }
  server = await serve(routes);
  browser = await chromium.launch();
  page = await browser.newPage();
  await page.goto(server.origin);
});
after(async () => {
  await browser.close();
  await server.close();
});

const URL_ = "https://shop.example/desks";
const GOOD_HEAD = `
  <title>Standing desks for small rooms | Northfield</title>
  <meta name="description" content="Desks that fit a small room and rise in ten seconds. Free returns for 100 days.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="canonical" href="${URL_}">
  <meta property="og:title" content="Desks"><meta property="og:description" content="Desks">
  <meta property="og:image" content="https://shop.example/a.png"><meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","offers":{"@type":"Offer"}}]}</script>`;
const GOOD_BODY = `<h1>Desks</h1><h2>Sizes</h2><p>${"A desk for a small room. ".repeat(15)}</p><a href="/chairs">Chairs</a><img src="a.png" alt="A desk">`;
const html = ({ head = GOOD_HEAD, body = GOOD_BODY, lang = ' lang="en"' } = {}) =>
  `<!doctype html><html${lang}><head>${head}</head><body>${body}</body></html>`;

/** @param {string} now @param {object} [more] */
const check = (now, more = {}) =>
  page.evaluate(
    async (capture) => {
      const [{ factsOf }, { canvasMeasure }, { runChecks }, { toMarkdown }] = await Promise.all(
        ["/facts.js", "/fit.js", "/checks/index.js", "/markdown.js"].map((file) => import(file)),
      );
      const facts = factsOf(capture, canvasMeasure());
      const findings = runChecks(facts);
      return {
        ids: findings.map((/** @type {{ id: string }} */ f) => f.id),
        findings,
        facts: { ...facts, url: facts.url.href },
        markdown: toMarkdown(facts, findings, new Date(0)),
      };
    },
    {
      url: URL_,
      contentType: "text/html",
      html: now,
      sent: { status: 200, url: URL_, robotsTag: "", text: now },
      robots: { status: 200, url: "", robotsTag: "", text: "User-agent: *\nAllow: /" },
      llms: { status: 200, url: "", robotsTag: "", text: "# Shop" },
      ...more,
    },
  );
/** @param {string} text */
const answer = (text, status = 200, robotsTag = "", url = URL_) => ({ status, url, robotsTag, text });

test("a good page has no finding", async () => {
  assert.deepEqual((await check(html())).findings, []);
});

test("an empty page", async () => {
  const { ids } = await check(html({ head: "", body: "", lang: "" }));
  assert.deepEqual(ids, ["canonical", "title", "description", "heading", "language", "viewport", "internal_links", "share_image", "share_text", "structured_data"]);
});

/** @type {Array<[string, string, object, string[]]>} */
const CASES = [
  ["a short title", html({ head: GOOD_HEAD.replace(/<title>.*<\/title>/, "<title>Home</title>") }), {}, ["title_length"]],
  ["a wide title", html({ head: GOOD_HEAD.replace("| Northfield", "that rise in ten seconds and come with free returns for a hundred days") }), {}, ["title_length"]],
  ["two titles", html({ head: `${GOOD_HEAD}<title>Another title of the page</title>` }), {}, ["title_repeated"]],
  ["a title inside an svg is not a page title", html({ body: `${GOOD_BODY}<svg><title>Icon</title></svg>` }), {}, []],
  ["a meta noindex", html({ head: `${GOOD_HEAD}<meta name="ROBOTS" content="NOINDEX,follow">` }), {}, ["indexable"]],
  ["a noindex header", html(), { sent: answer(html(), 200, "noindex") }, ["indexable"]],
  ["a noindex that a script removes", html(), { sent: answer(html({ head: `${GOOD_HEAD}<meta name="robots" content="noindex">` })) }, ["indexable"]],
  ["another canonical", html({ head: GOOD_HEAD.replace(`href="${URL_}"`, 'href="/tables"') }), {}, ["canonical"]],
  ["a canonical that differs in case and slash only", html({ head: GOOD_HEAD.replace(`href="${URL_}"`, 'href="/Desks/"') }), {}, []],
  ["Google blocked", html(), { robots: answer("User-agent: Googlebot\nDisallow: /desks") }, ["google_allowed"]],
  ["robots.txt with a server error", html(), { robots: answer("", 503) }, ["google_allowed"]],
  ["a web page in place of robots.txt and llms.txt", html(), { robots: answer("<!DOCTYPE html>"), llms: answer("<html>") }, ["llms_txt"]],
  ["an assistant blocked", html(), { robots: answer("User-agent: GPTBot\nUser-agent: OAI-SearchBot\nDisallow: /") }, ["assistants_allowed"]],
  ["a training crawler blocked", html(), { robots: answer("User-agent: GPTBot\nDisallow: /") }, []],
  ["a skipped level and an empty heading", html({ body: `${GOOD_BODY}<h4>Small</h4><h5></h5>` }), {}, ["heading_order", "heading_empty"]],
  ["two main headings", html({ body: `${GOOD_BODY}<h1>More</h1>` }), {}, ["heading"]],
  ["images without alt text, but no pixel and no hidden one", html({ body: `${GOOD_BODY}<img src=b.png><img src=c.gif width=1 height=1><img src=d.png role=presentation><img src=e.png alt="">` }), {}, ["image_text"]],
  ["a pixel in a noscript does not end the head", html({ head: `<noscript><img src=p.gif></noscript>${GOOD_HEAD}` }), {}, []],
  ["links", html({ body: `${GOOD_BODY}<a href="/x" rel="nofollow">x</a><a href="https://other.example/"></a>` }), {}, ["internal_nofollow", "link_text"]],
  ["links with a name from an attribute, hidden links and links on the page", html({ body: `${GOOD_BODY}<b id=n>Name</b><a href="/1"><svg aria-label="Logo"></svg></a><a href="/2" aria-labelledby="n"></a><a href="/3"><i title="Up"></i></a><a href="/4" aria-hidden="true"></a><a href="#top"></a>` }), {}, []],
  ["broken JSON-LD", html({ head: `${GOOD_HEAD}<script type="application/ld+json">{"@type": "Product",}</script>` }), {}, ["structured_data"]],
  ["JSON-LD without a context", html({ head: `${GOOD_HEAD}<script type="application/ld+json">{"@type": "Product"}</script>` }), {}, ["structured_data_context"]],
  ["hreflang", html({ head: `${GOOD_HEAD}<link rel="alternate" hreflang="en-UK" href="/uk"><link rel="alternate" hreflang="de" href="https://shop.example/de">` }), {}, ["hreflang_code", "hreflang_address", "hreflang_self"]],
  ["a full hreflang set", html({ head: `${GOOD_HEAD}<link rel="alternate" hreflang="en" href="${URL_}"><link rel="alternate" hreflang="de" href="https://shop.example/de">` }), {}, []],
  ["a relative share image", html({ head: GOOD_HEAD.replace("https://shop.example/a.png", "/a.png") }), {}, ["share_image"]],
  ["a page from scripts", html(), { sent: answer('<html lang="en"><div id="root"></div></html>') }, ["plain_text", "late_tags"]],
  ["a page that is gone", html(), { sent: answer("", 404) }, ["status"]],
  ["a refusal proves nothing", html(), { sent: answer("", 403) }, []],
  ["a sign-in page in place of the page", html(), { sent: answer("<html>", 200, "noindex", "https://shop.example/login") }, []],
  ["nothing read", html(), { sent: null, robots: null, llms: null }, []],
];
for (const [name, now, more, ids] of CASES) {
  test(name, async () => assert.deepEqual((await check(now, more)).ids, ids));
}

test("text in open shadow roots counts", async () => {
  const { facts } = await check(html({ body: `${GOOD_BODY}<x-a><template shadowrootmode="open"><h2>Inside</h2><p>four words in here</p></template></x-a><template><p>not shown</p></template>` }));
  assert.equal(facts.page.headings.at(-1).text, "Inside");
  assert.ok(facts.page.texts.includes("four words in here"));
  assert.ok(!facts.page.texts.includes("not shown"));
});

test("the Markdown keeps page text as text", async () => {
  const { markdown } = await check(html({ head: GOOD_HEAD.replace("Standing desks", "[x](http://y) `z` &lt;b>") }));
  assert.match(markdown, /- Title: \\\[x\\\]\(http:\/\/y\) \\`z\\` \\<b\\>/);
  assert.match(markdown, /^# SEO check of https:\/\/shop\.example\/desks\n\nBirchSeek SEO Check, 1970-01-01\n/);
});
