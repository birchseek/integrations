/** Adds the interface to a collection and reads what the item form shows. Usage: e2e.mjs URL [SCREENSHOT_FOLDER] */
import assert from "node:assert/strict";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { chromium } from "playwright-core";

const [url, shots] = process.argv.slice(2);
const login = { email: "admin@example.com", password: "northfield-desk" };

let token;
async function api(method, path, body) {
  const response = await fetch(url + path, {
    method,
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  assert.ok(response.ok, `${method} ${path}: ${response.status} ${text}`);
  return text ? JSON.parse(text).data : null;
}
token = (await api("POST", "/auth/login", login)).access_token;

const input = (field, type, name = "input", options = null) => ({
  field,
  type,
  schema: {},
  meta: { interface: name, options, width: "full" },
});
await api("POST", "/collections", {
  collection: "articles",
  schema: {},
  meta: { icon: "article" },
  fields: [
    { field: "id", type: "integer", schema: { is_primary_key: true, has_auto_increment: true }, meta: { hidden: true } },
    input("title", "string"),
    input("summary", "text", "input-multiline"),
    input("slug", "string"),
    input("keyword", "string"),
    input("body", "text", "input-rich-text-html"),
    { field: "seo_check", type: "alias", schema: null, meta: { interface: "birchseek-seo-check", special: ["alias", "no-data"], width: "full" } },
  ],
});
const { id } = await api("POST", "/items/articles", {
  title: "How to choose a standing desk for a small room, a shared office or a home studio",
  summary: "Measure the room first.",
  slug: "choose-a-standing-desk",
  keyword: "standing desk",
  body:
    "<p>A standing desk needs more room than its top.</p><h4>Measure the room</h4>" +
    "<p>About 38% of people who buy a desk send it back because it does not fit.</p>",
});

const browser = await chromium.launch({ executablePath: process.env.BROWSER || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(20_000);
  const outside = new Set();
  page.on("request", (request) => {
    const { host, protocol } = new URL(request.url());
    if (/^http/.test(protocol) && host !== new URL(url).host) outside.add(host);
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));

  // Directus 12 asks for a license key and an owner.
  for (const name of ["Skip", "Remind Later"]) {
    await page.addLocatorHandler(page.getByRole("button", { name, exact: true }), (button) => button.click());
  }

  await page.goto(`${url}/admin/login`);
  await page.locator("input[type=email]").fill(login.email);
  await page.locator("input[type=password]").fill(login.password);
  await page.keyboard.press("Enter");
  await page.waitForURL(/admin\/(?!login)/);

  // The settings of the field have a select for each field of the article.
  await page.goto(`${url}/admin/settings/data-model/articles/seo_check`);
  await page.getByText("Interface", { exact: true }).first().click();
  await page.getByText("Text format").waitFor();
  if (shots) await shot(page, "settings");

  await page.goto(`${url}/admin/content/articles/${id}`);
  await page.getByText("Select the title, the description or the text").waitFor();
  await api("PATCH", "/fields/articles/seo_check", {
    meta: {
      options: {
        titleField: "title",
        descriptionField: "summary",
        slugField: "slug",
        keywordField: "keyword",
        textField: "body",
      },
    },
  });
  await page.reload();
  const panel = page.locator(".seo-check");
  await panel.getByText("The title is 723 px wide").waitFor();
  const text = (await panel.innerText()).replace(/\s+/g, " ");
  console.log(text);
  for (const part of [
    "The title is 723 px wide",
    "The description has 23 characters",
    '"Measure the room" is an h4 after an h1',
    'No source link for "About 38%',
    "Title width 723 of 600 pixels",
    "Keyword: slug Found",
    "Keyword: description Not found",
  ]) {
    assert.ok(text.includes(part), part);
  }
  if (shots) {
    await panel.scrollIntoViewIfNeeded();
    await shot(page, "form");
  }

  // It follows changes that are not saved.
  const title = page.locator(".field", { hasText: "Title" }).locator("input").first();
  await title.fill("How to choose a standing desk");
  await panel.getByText("The title is").waitFor({ state: "detached" });
  await title.fill("");
  await panel.getByText("The page has no title.").waitFor();

  assert.deepEqual(errors, []);
  console.log(`requests to other hosts: ${[...outside].join(", ") || "none"}`);
} catch (error) {
  if (shots) await shot((await browser.contexts())[0].pages()[0], "failure");
  throw error;
} finally {
  await browser.close();
}

async function shot(page, name) {
  await sleep(800);
  await page.screenshot({ path: join(shots, `${name}.png`) });
}
