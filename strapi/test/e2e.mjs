// Sets up the plugin in a running Strapi through its admin API, sends the delivery suite, and reads
// what Strapi stored. Usage: e2e.mjs URL

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const url = process.argv[2];
const SECRET = "whsec_strapi_test";
const endpoint = `${url}/api/birchseek/articles`;
const tool = new URL("../../tools/deliver.mjs", import.meta.url).pathname;
const fixture = JSON.parse(readFileSync(new URL("../../fixtures/article.json", import.meta.url), "utf8"));

let token = "";
async function call(method, path, body, expected = 200) {
  const response = await fetch(url + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  assert.equal(response.status, expected, `${method} ${path}: ${response.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}
async function deliver(change = {}, id = randomUUID()) {
  const body = JSON.stringify({ ...fixture, article: { ...fixture.article, ...change } });
  const t = Math.floor(Date.now() / 1000);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-birchseek-event": "article.published",
      "x-birchseek-delivery-id": id,
      "x-birchseek-signature": `t=${t},v1=${createHmac("sha256", SECRET).update(`${t}.${body}`).digest("hex")}`,
    },
    body,
  });
  return { status: response.status, ...(await response.json()) };
}
const entry = async (type, id, status = "draft") =>
  (await call("GET", `/content-manager/collection-types/api::${type}.${type}/${id}?status=${status}`)).data;

// Without a token there are no settings, and without a secret there are no deliveries.
await call("GET", "/birchseek/settings", undefined, 401);
await call("PUT", "/birchseek/settings", {}, 401);
await call("GET", "/birchseek/fields", undefined, 401);
assert.equal((await deliver()).status, 401);

const person = { email: "a@example.com", password: "Password1234" };
const login = await fetch(`${url}/admin/register-admin`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ ...person, firstname: "A" }),
});
token = login.ok ? (await login.json()).data.token : (await call("POST", "/admin/login", person)).data.token;

const view = await call("GET", "/birchseek/settings");
assert.equal(view.hasSecret, false);
const article = view.contentTypes.find((type) => type.uid === "api::article.article");
assert.equal(article.seo, "seo");
const fields = {
  title: "title", body: "content", slug: "slug", excerpt: "description", cover: "cover", tags: "tags", author: "author", date: "publishDate",
};
const settings = { contentType: article.uid, fields, publish: false, urlTemplate: "https://example.com/blog/{slug}" };
await call("PUT", "/birchseek/settings", { settings: { ...settings, fields: { title: "nope", body: "content" } } }, 400);
await call("PUT", "/birchseek/settings", { settings: { ...settings, publish: "yes" } }, 400);
const saved = await call("PUT", "/birchseek/settings", { settings, secret: SECRET });
assert.equal(saved.hasSecret, true);
assert.ok(!JSON.stringify(saved).includes(SECRET));

console.log(execFileSync(process.execPath, [tool, "--url", endpoint, "--secret", SECRET, "--suite"], { encoding: "utf8" }));

// Drafts with blocks, media and the SEO component.
const id = randomUUID();
const first = await deliver({ id, slug: "desk", meta: { title: "A long meta title ".repeat(6), description: fixture.article.meta.description } });
assert.deepEqual([first.status, first.url], ["draft", "https://example.com/blog/desk"]);
const draft = await entry("article", first.id);
assert.equal(draft.content.filter((block) => block.type === "image").length, 1);
assert.match(draft.content.find((block) => block.type === "image").image.url, /\/uploads\//);
assert.ok(draft.cover.url.startsWith("/uploads/") && draft.cover.alternativeText);
assert.ok(draft.description.length <= 80 && draft.seo.metaTitle.length <= 60);
assert.equal(draft.seo.metaImage.id, draft.cover.id);
assert.equal(draft.seo.structuredData["@context"], "https://schema.org");
assert.deepEqual(draft.tags, fixture.article.tags);

// A second article with the same slug gets another one.
assert.equal((await deliver({ id: randomUUID(), slug: "desk" })).url, "https://example.com/blog/desk-2");

// A person publishes and changes the entry. An update keeps that.
const path = `/content-manager/collection-types/api::article.article/${first.id}`;
await call("PUT", path, { slug: "my-desk", author: "Ann", seo: { ...draft.seo, canonicalURL: "https://example.com/x" } });
await call("POST", `${path}/actions/publish`, {});
const files = (await call("GET", "/upload/files?pageSize=100")).results.length;
const second = await deliver({ id, slug: "desk", title: "New title" });
assert.deepEqual([second.id, second.status, second.url], [first.id, "published", "https://example.com/blog/my-desk"]);
const live = await entry("article", first.id, "published");
assert.deepEqual([live.title, live.slug, live.author], ["New title", "my-desk", "Ann"]);
assert.equal(live.seo.canonicalURL, "https://example.com/x");
assert.equal(live.seo.metaImage.id, draft.cover.id);
assert.equal((await call("GET", "/upload/files?pageSize=100")).results.length, files);

// A deleted entry is created again.
await call("DELETE", path);
const third = await deliver({ id });
assert.equal(third.status, "draft");
assert.notEqual(third.id, first.id);

// Markdown, published at once. Strapi refuses it, because a required field is empty.
const page = { contentType: "api::page.page", fields: { title: "title", body: "body" }, publish: true, urlTemplate: "" };
await call("PUT", "/birchseek/settings", { settings: page });
const kept = await deliver({ id });
assert.equal(kept.status, "draft");
const stored = await entry("page", kept.id);
assert.ok(stored.body.includes("## How to compare the options") && stored.body.includes("/uploads/"));
assert.match((await call("GET", "/birchseek/settings")).lastDelivery.result, /did not publish/);

// The language of the article is en-US, and the project has en and de.
await call("POST", "/i18n/locales", { name: "German (de)", code: "de", isDefault: false });
assert.equal(stored.locale, "en");
const german = await deliver({ id: randomUUID(), locale: "de-DE" });
assert.equal((await call("GET", `/content-manager/collection-types/api::page.page/${german.id}?status=draft&locale=de`)).data.locale, "de");

// HTML in a custom field of a type with no drafts.
const guide = { contentType: "api::guide.guide", fields: { title: "name", body: "text" }, publish: false, urlTemplate: "" };
await call("PUT", "/birchseek/settings", { settings: guide });
assert.equal((await call("GET", "/birchseek/fields")).format, "html");
const html = await deliver({ id });
assert.equal(html.status, "published");
assert.match((await entry("guide", html.id)).text, /<h2>How to compare the options<\/h2>[\s\S]*youtube-nocookie/);

// A failure tells BirchSeek to try again.
await call("PUT", "/birchseek/settings", { settings: { ...page, contentType: null, fields: {} } });
assert.equal((await deliver({ id })).status, 500);
await call("PUT", "/birchseek/settings", { settings });
console.log("ok: entries");
