/** Sends articles to a running Payload and reads what it stored. Usage: e2e.mjs drafts|publish|plain URL [SCREENSHOT_FOLDER] */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [name, url, shots] = process.argv.slice(2);
const SECRET = "whsec_payload_test";
const endpoint = `${url}/api/birchseek/articles`;
const tool = new URL("../../tools/deliver.mjs", import.meta.url).pathname;
const fixture = JSON.parse(readFileSync(new URL("../../fixtures/article.json", import.meta.url), "utf8"));
const collection = name === "plain" ? "notes" : "posts";

for (let i = 0; i < 60 && !(await fetch(`${url}/api/users/me`).catch(() => null))?.ok; i++) await sleep(500);

let token = "";
async function call(method, path, body) {
  const response = await fetch(`${url}/api/${path}`, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `JWT ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  assert.ok(response.ok, `${method} ${path}: ${response.status} ${text.slice(0, 400)}`);
  return JSON.parse(text);
}
async function deliver(change = {}, id = randomUUID()) {
  const body = JSON.stringify({ ...fixture, article: { ...fixture.article, ...change } });
  const t = Math.floor(Date.now() / 1000);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-birchseek-delivery-id": id,
      "x-birchseek-signature": `t=${t},v1=${createHmac("sha256", SECRET).update(`${t}.${body}`).digest("hex")}`,
    },
    body,
  });
  return { http: response.status, ...(await response.json()) };
}
const entry = (id, query = "draft=true") => call("GET", `${collection}/${id}?depth=1&${query}`);

token = (await call("POST", "users/login", { email: "admin@example.com", password: "northfield-desk" })).token;
console.log(execFileSync(process.execPath, [tool, "--url", endpoint, "--secret", SECRET, "--suite"], { encoding: "utf8" }));
assert.equal((await fetch(endpoint)).status, 405);

const id = randomUUID();
const types = (node) => [node.type, ...(node.children ?? []).flatMap(types)];

if (name === "plain") {
  const first = await deliver({ id });
  assert.deepEqual([first.http, first.status, first.url], [200, "published", undefined]);
  const note = await entry(first.id, "");
  assert.ok(note.body.startsWith("A team that picks") && note.body.includes("https://api.birchseek.com/m/"));
  assert.equal(note.tags, "reporting, buying guides");
}

if (name === "publish") {
  const first = await deliver({ id, slug: "desk" });
  assert.deepEqual([first.status, first.url], ["published", `${url}/blog/desk`]);
  const live = await entry(first.id, "");
  assert.deepEqual([live._status, live.category], ["published", "Guides"]);
  // An update of a live entry goes live.
  assert.equal((await deliver({ id, title: "A new title" })).status, "published");
  assert.equal((await entry(first.id, "")).title, "A new title");
  // Changes that a person has not published wait, and the update waits with them.
  await call("PATCH", `posts/${first.id}?draft=true`, { _status: "draft", category: "Changed" });
  assert.equal((await deliver({ id, title: "A third title" })).status, "published");
  const [now, waiting] = [await entry(first.id, ""), await entry(first.id)];
  assert.deepEqual([now.title, now.category], ["A new title", "Guides"]);
  assert.deepEqual([waiting.title, waiting.category], ["A third title", "Changed"]);
}

if (name === "drafts") {
  const first = await deliver({ id, slug: "desk" });
  assert.deepEqual([first.status, first.url], ["draft", `${url}/blog/desk`]);
  const draft = await entry(first.id);
  assert.equal(draft._status, "draft");
  assert.equal(draft.birchseekId, id);
  const nodes = types(draft.content.root);
  for (const type of ["heading", "table", "quote", "list", "upload", "link"]) assert.ok(nodes.includes(type), type);
  assert.equal(draft.content.root.children[0].type, "paragraph", "the title is not in the body");
  assert.ok(draft.hero.alt && draft.hero.filename.startsWith(fixture.article.featured_image.sha256));
  assert.equal(draft.meta.image.id, draft.hero.id);
  assert.equal(draft.meta.title, fixture.article.meta.title);
  assert.deepEqual(draft.tags, fixture.article.tags);
  assert.equal(draft.schema["@context"], "https://schema.org");

  // Another article with the same slug gets a free one, and the images are not copied again.
  const files = (await call("GET", "media")).totalDocs;
  assert.equal((await deliver({ id: randomUUID(), slug: "desk" })).url, `${url}/blog/desk-2`);
  assert.equal((await call("GET", "media")).totalDocs, files);

  // An update keeps what a person set.
  await call("PATCH", `posts/${first.id}?draft=true`, { slug: "my-desk", tags: ["mine"], meta: { ...draft.meta, note: "Keep", image: draft.hero.id } });
  const update = await deliver({ id, title: "A new title" });
  assert.deepEqual([update.id, update.status, update.url], [first.id, "draft", `${url}/blog/my-desk`]);
  const after = await entry(first.id);
  assert.deepEqual([after.title, after.slug, after.tags, after.meta.note], ["A new title", "my-desk", ["mine"], "Keep"]);

  // An article in another language goes into its locale.
  const german = await deliver({ id: randomUUID(), slug: "tisch", title: "Tisch", locale: "de-DE" });
  assert.equal((await entry(german.id, "draft=true&locale=de&fallback-locale=none")).title, "Tisch");
  assert.ok(!(await entry(german.id, "draft=true&locale=en&fallback-locale=none")).title);

  // A deleted entry comes back. A copy does not take the updates.
  const copy = (await call("POST", `posts/${first.id}/duplicate?draft=true`, { slug: "copy", _status: "draft" })).doc;
  assert.ok(!copy.birchseekId);
  await call("DELETE", `posts/${first.id}`);
  const again = await deliver({ id });
  assert.ok(again.http === 200 && again.id !== first.id && again.id !== String(copy.id));

  await form(again.id);
}
console.log("done");

/** The edit view shows the stored text, and the check follows changes that are not saved. */
async function form(post) {
  const { chromium } = createRequire(join(process.cwd(), "x.js"))("playwright-core");
  const browser = await chromium.launch({ executablePath: process.env.BROWSER });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  try {
    await page.goto(`${url}/admin/collections/posts/${post}`);
    const panel = page.locator(".birchseek-check");
    await panel.getByText("Title width").waitFor();
    await page.locator("[data-lexical-editor] table").first().waitFor();
    await page.locator("[data-lexical-editor] h2").first().waitFor();
    if (shots) await page.screenshot({ path: join(shots, "entry-light.png") });
    await page.locator("#field-meta__title").fill("How to choose a standing desk for a small room, a shared office or a home studio");
    await panel.getByText("The title is 723 px wide").waitFor();
    await page.locator("#field-meta__description").fill("");
    await page.locator("#field-summary").fill("");
    await panel.getByText("The page has no meta description.").waitFor();
    console.log((await panel.innerText()).replace(/\s+/g, " "));
    if (shots) {
      await page.screenshot({ path: join(shots, "check-light.png") });
      await page.emulateMedia({ colorScheme: "dark" });
      await page.reload();
      await panel.getByText("Title width").waitFor();
      await sleep(800);
      await page.screenshot({ path: join(shots, "check-dark.png") });
      await page.setViewportSize({ width: 390, height: 844 });
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(shots, "check-390.png") });
    }
    assert.deepEqual(errors, []);
  } catch (error) {
    if (shots) await page.screenshot({ path: join(shots, "failure.png") });
    throw error;
  } finally {
    await browser.close();
  }
}
