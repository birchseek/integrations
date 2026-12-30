/** Sends articles to the receiver, reads what Sanity stored, and checks the panel in the Studio. Usage: e2e.mjs STUDIO_URL [SCREENSHOT_FOLDER] */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const [studio, shots] = process.argv.slice(2);
const project = process.env.SANITY_STUDIO_PROJECT;
const token = process.env.SANITY_TOKEN;
const SECRET = "whsec_sanity_test";
const tool = new URL("../../tools/deliver.mjs", import.meta.url).pathname;
const fixture = JSON.parse(readFileSync(new URL("../../fixtures/article.json", import.meta.url), "utf8"));

// The packages of the test folder, as a project would load them.
const here = createRequire(join(process.cwd(), "x.js"));
const load = (name) => import(pathToFileURL(here.resolve(name)).href);
const { createClient } = await load("@sanity/client");
const { createSanityReceiver } = await load("@birchseek/sanity-plugin/receiver");
const { toNodeHandler } = await load("@birchseek/receiver/node");
const { fields } = await import(pathToFileURL(join(process.cwd(), "fields.ts")).href);

const client = createClient({ projectId: project, dataset: "production", apiVersion: "2026-12-01", token, useCdn: false });
const settings = { client, secret: SECRET, type: "post", fields, url: (post) => `https://example.com/blog/${post.slug.current}` };
const serve = async (options) => {
  const server = createServer(toNodeHandler(createSanityReceiver({ ...settings, ...options }))).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
};
const [drafts, live] = await Promise.all([serve({}), serve({ publish: true, tableType: "table", values: () => ({ note: "New" }) })]);
const made = [];

async function deliver({ url }, change = {}, id = randomUUID()) {
  const body = JSON.stringify({ ...fixture, article: { ...fixture.article, ...change } });
  const t = Math.floor(Date.now() / 1000);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "x-birchseek-delivery-id": id,
      "x-birchseek-signature": `t=${t},v1=${createHmac("sha256", SECRET).update(`${t}.${body}`).digest("hex")}`,
    },
    body,
  });
  const answer = { http: response.status, ...(await response.json()) };
  assert.equal(answer.http, 200, JSON.stringify(answer));
  if (!made.includes(answer.id)) made.push(answer.id);
  return answer;
}

try {
  const { stdout } = await promisify(execFile)(process.execPath, [tool, "--url", drafts.url, "--secret", SECRET, "--suite"]);
  console.log(stdout);
  made.push(/^entry (\S+)/m.exec(stdout)[1]);

  // A draft with text, images and the fields of an object.
  const id = randomUUID();
  const slug = `desk-${id.slice(0, 8)}`;
  const first = await deliver(drafts, { id, slug });
  assert.deepEqual([first.status, first.url], ["draft", `https://example.com/blog/${slug}`]);
  const draft = await client.getDocument(`drafts.${first.id}`);
  assert.equal(await client.getDocument(first.id), undefined, "nothing is published");
  assert.equal(draft.seo.title, fixture.article.meta.title);
  assert.deepEqual(draft.tags, fixture.article.tags);
  assert.equal(draft.body[0].style, "normal", "the title is not in the body");
  const image = draft.body.find(({ _type }) => _type === "image");
  assert.ok(image.alt && image.asset._ref.startsWith("image-") && draft.mainImage.alt);
  assert.equal(JSON.parse(draft.structuredData)["@context"], "https://schema.org");

  // An update keeps what a person set, and uses the same assets.
  await client.patch(draft._id).set({ slug: { _type: "slug", current: `my-${slug}` }, tags: ["mine"], note: "Keep" }).commit();
  const update = await deliver(drafts, { id, title: "A new title" });
  assert.deepEqual([update.id, update.status, update.url], [first.id, "draft", `https://example.com/blog/my-${slug}`]);
  const after = await client.getDocument(draft._id);
  assert.deepEqual([after.title, after.tags, after.note, after.mainImage.asset._ref], ["A new title", ["mine"], "Keep", draft.mainImage.asset._ref]);

  // A document that goes live at once, then one with changes that wait.
  const liveId = randomUUID();
  const published = await deliver(live, { id: liveId, slug });
  assert.equal(published.status, "published");
  const page = await client.getDocument(published.id);
  assert.deepEqual([page.note, page.body.find(({ _type }) => _type === "table").rows.length], ["New", 3]);
  assert.equal((await deliver(drafts, { id: liveId, title: "Second" })).status, "published");
  assert.equal((await client.getDocument(published.id)).title, "Second");
  await client.create({ ...page, _id: `drafts.${published.id}`, note: "Waiting" });
  assert.equal((await deliver(drafts, { id: liveId, title: "Third" })).status, "published");
  const [now, waiting] = await client.getDocuments([published.id, `drafts.${published.id}`]);
  assert.deepEqual([now.title, waiting.title, waiting.note], ["Second", "Third", "Waiting"]);

  // Another article with the same slug, and a document that a person deleted.
  assert.match((await deliver(drafts, { id: randomUUID(), slug })).url, new RegExp(`${slug}-2$`));
  await client.delete(draft._id);
  assert.equal((await deliver(drafts, { id, slug })).id, first.id);

  // Visitors do not see the deliveries.
  const visitor = client.withConfig({ token: undefined });
  assert.equal(await visitor.getDocument("birchseek.deliveries").catch(() => undefined), undefined);

  await panel(first.id, draft._id);
  console.log("done");
} finally {
  for (const { server } of [drafts, live]) server.close();
  await client.delete({ query: "*[_id in $ids]", params: { ids: made.flatMap((id) => [id, `drafts.${id}`]) } });
}

async function panel(id, draftId) {
  const { chromium } = here("playwright-core");
  const browser = await chromium.launch({ executablePath: process.env.BROWSER || undefined });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [`__studio_auth_token_${project}`, JSON.stringify({ token })],
  );
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  // Sanity shows its news in a dialog.
  await page.addLocatorHandler(page.getByRole("button", { name: "Got it" }), (button) => button.click());
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  try {
    await page.goto(`${studio}/structure/post;${id}`);
    await page.getByRole("button", { name: "SEO check" }).click();
    await page.getByText("Title width").waitFor();
    if (shots) await page.screenshot({ path: join(shots, "document.png") });
    await client.patch(draftId).set({ "seo.title": "How to choose a standing desk for a small room, a shared office or a home studio", "seo.description": "", excerpt: "" }).commit();
    await page.getByText("The title is 723 px wide").waitFor();
    await page.getByText("The page has no meta description.").waitFor();
    if (shots) {
      await page.screenshot({ path: join(shots, "check-light.png") });
      await page.emulateMedia({ colorScheme: "dark" });
      await sleep(1000);
      await page.screenshot({ path: join(shots, "check-dark.png") });
      await page.setViewportSize({ width: 390, height: 844 });
      await sleep(1000);
      await page.screenshot({ path: join(shots, "check-390.png") });
    }
    assert.deepEqual(errors, []);
  } catch (error) {
    if (shots) await page.screenshot({ path: join(shots, "failure.png") }).catch(() => undefined);
    throw error;
  } finally {
    await browser.close();
  }
}
