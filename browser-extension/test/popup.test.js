/** The built extension on a local site, opened with a real click on its icon. */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { isFirefox, launch } from "./browser.js";
import { serve } from "./server.js";
import { until } from "./until.js";

const POLICY = "default-src 'none'; script-src 'unsafe-inline'; connect-src";
/** @type {Awaited<ReturnType<typeof launch>>} */
let browser;
/** @type {Awaited<ReturnType<typeof serve>>} */
let site;

before(async () => {
  site = await serve({
    "/": {
      headers: { "x-robots-tag": "noindex", "content-security-policy": `${POLICY} 'self'`, "set-cookie": "session=1" },
      body: `<!doctype html><html lang="en"><title>A page with a strict policy</title><h1>Links</h1>
        <a href="/good">Good</a> <a href="/gone">Gone</a> <a href="/get-only">Get only</a><div id="late"></div>
        <script>const s = document.getElementById("late").attachShadow({ mode: "open" }); s.innerHTML = "<p>This text comes from a script</p>";</script>`,
    },
    "/closed": { headers: { "content-security-policy": `${POLICY} 'none'` }, body: "<title>Closed</title>" },
    "/good": "<title>Good</title>",
    "/file.txt": { headers: { "content-type": "text/plain" }, body: "text" },
    "/robots.txt": { headers: { "content-type": "text/plain" }, body: "User-agent: PerplexityBot\nDisallow: /" },
  });
  browser = await launch();
});
after(async () => {
  await browser.close();
  await site.close();
});

test("a page with a strict content policy", async () => {
  const popup = await browser.open(`${site.origin}/`);
  assert.match(await popup.result(), /^\d+ to correct, \d+ to consider$/);
  const text = await popup.evaluate("document.body.textContent");
  assert.match(text, /The page asks Google not to show it/);
  assert.match(text, /robots\.txt keeps out Perplexity,/);
  assert.match(text, /This text comes from a script/);
  assert.ok(site.requests.some((r) => r.url === "/robots.txt" && r.cookie === undefined));

  await popup.evaluate("document.querySelector('.link-check button').click()");
  await until(() => popup.evaluate("document.querySelector('.link-check [role=status]').textContent.includes('checked')"));
  const after = await popup.evaluate("document.getElementById('report').textContent");
  assert.match(after, /2 links lead to an error/);
  assert.match(after, /404 http:\/\/localhost:\d+\/gone/);
  assert.ok(site.requests.filter((r) => r.url === "/gone").every((r) => r.cookie === undefined));
  assert.equal(await popup.evaluate("document.getElementById('audit').hidden"), true);
  await popup.close();
});

test("a page whose policy forbids every request", async () => {
  const popup = await browser.open(`${site.origin}/closed`);
  await popup.result();
  const text = await popup.evaluate("document.body.textContent");
  // Firefox holds the requests of an extension to the policy of the page.
  assert.equal(text.includes("The page did not let this check read its HTML."), isFirefox);
  await popup.close();
});

test("a file and a page of the browser", async () => {
  const file = await browser.open(`${site.origin}/file.txt`);
  assert.match(await file.result(), /This is a file/);
  await file.close();
  const own = await browser.open(isFirefox ? "about:license" : "chrome://version/");
  assert.match(await own.result(), /does not let extensions read this page/);
  await own.close();
});
