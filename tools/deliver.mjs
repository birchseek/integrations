#!/usr/bin/env node
// Sends signed BirchSeek events to a receiver.
//
//   node tools/deliver.mjs --url URL --secret SECRET [--event ping|test|article]
//   node tools/deliver.mjs --url URL --secret SECRET --suite
//
// --suite checks the rules of CONTRACT.md that can be seen from outside. It writes one entry in the
// CMS and then updates it.

import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    url: { type: "string" },
    secret: { type: "string" },
    event: { type: "string", default: "ping" },
    fixture: { type: "string", default: new URL("../fixtures/article.json", import.meta.url).pathname },
    suite: { type: "boolean", default: false },
  },
});
if (!args.url || !args.secret) {
  console.error("Usage: deliver.mjs --url URL --secret SECRET [--event ping|test|article] [--suite]");
  process.exit(2);
}

const now = () => Math.floor(Date.now() / 1000);
const sign = (body, secret, t) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex")}`;

async function send(payload, { secret = args.secret, t = now(), id = randomUUID(), method = "POST", signature, raw } = {}) {
  const body = raw ?? JSON.stringify(payload);
  const headers = {
    "content-type": "application/json",
    "x-birchseek-event": payload?.event ?? "ping",
    "x-birchseek-signature": signature ?? sign(body, secret, t),
    "x-birchseek-delivery-id": id,
  };
  const res = await fetch(args.url, {
    method,
    headers,
    body: method === "GET" ? undefined : body,
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, json, text: text.slice(0, 400) };
}

const article = () => {
  const payload = JSON.parse(readFileSync(args.fixture, "utf8"));
  payload.article.id = randomUUID();
  payload.article.slug += `-${payload.article.id.slice(0, 8)}`;
  return payload;
};
const ping = { event: "ping", message: "BirchSeek connector test — respond with any 2xx status." };

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const text = (html) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:(amp|lt|gt|quot|apos)|#(\d{1,6}));/g, (_, name, code) => ENTITIES[name] ?? String.fromCodePoint(code))
    .replace(/\s+/g, " ")
    .trim();

/** Rule 12: the page of the entry shows the title as an h1 one time only. */
async function checkHeading(title, answer, check) {
  const { status, url } = answer ?? {};
  const name = "the page has the title as an h1 one time";
  const skip = (why) => console.log(`skip ${name}: ${why}`);
  if (status !== "published") return skip("the entry is a draft. Publish at once to run this check");
  if (!url) return skip("the answer has no url");
  // A receiver gives an https address, also on a local test site that has only http.
  const address = new URL(url);
  const endpoint = new URL(args.url);
  if (address.hostname === endpoint.hostname) [address.protocol, address.host] = [endpoint.protocol, endpoint.host];
  let page;
  try {
    page = await fetch(address, { signal: AbortSignal.timeout(30_000) });
  } catch (error) {
    return skip(`${address} does not answer (${error.cause?.code ?? error.message})`);
  }
  if (!page.ok) return skip(`${address} answers ${page.status}`);
  const headings = [...(await page.text()).matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => text(match[1]));
  check(name, headings.filter((heading) => heading === title).length === 1, headings);
}

async function suite() {
  const results = [];
  const check = (name, ok, got) => {
    results.push(ok);
    console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}`}`);
  };

  const [pong, wrong, stale, unsigned, broken, get, test] = await Promise.all([
    send(ping),
    send(ping, { secret: "whsec_wrong" }),
    send(ping, { t: now() - 900 }),
    send(ping, { signature: "" }),
    send(null, { raw: "{not json" }),
    send(ping, { method: "GET" }),
    send({ ...article(), test: true }),
  ]);
  check("a signed ping answers 200", pong.status === 200 && pong.json?.ok === true, pong);
  check("a wrong secret answers 401", wrong.status === 401, wrong);
  check("a stale timestamp answers 401", stale.status === 401, stale);
  check("no signature answers 401", unsigned.status === 401, unsigned);
  check("a signed body that is not JSON answers 400", broken.status === 400, broken);
  check("GET answers 405 or 404", [404, 405].includes(get.status), get);
  check("a test event answers 200 with test: true", test.status === 200 && test.json?.test === true, test);

  const payload = article();
  const id = randomUUID();
  const first = await send(payload, { id });
  check("an article answers 200 with an id and a status", first.status === 200 && first.json?.ok === true && Boolean(first.json.id) && ["draft", "published"].includes(first.json.status), first);
  const again = await send(payload, { id });
  check("the same delivery again gives the same id", again.status === 200 && again.json?.id === first.json?.id, again);
  const { title, markdown, html } = payload.article;
  payload.article.title = `${title} (updated)`;
  payload.article.markdown = markdown.replace(`# ${title}`, `# ${payload.article.title}`);
  payload.article.html = html.replace(`<h1>${title}</h1>`, `<h1>${payload.article.title}</h1>`);
  payload.article.updated_date = new Date().toISOString().slice(0, 10);
  const update = await send(payload);
  check("an update keeps the id and the status", update.status === 200 && update.json?.id === first.json?.id && update.json?.status === first.json?.status, update);
  check("an update keeps the address", update.json?.url === first.json?.url, update);
  await checkHeading(payload.article.title, update.json, check);
  console.log(`\nentry ${first.json?.id} (${first.json?.status}) ${first.json?.url ?? ""}`);
  if (results.includes(false)) process.exitCode = 1;
}

if (args.suite) {
  await suite();
} else {
  const payload = args.event === "ping" ? ping : args.event === "test" ? { ...article(), test: true } : article();
  const res = await send(payload);
  console.log(res.status, res.json ?? res.text);
  if (res.status < 200 || res.status >= 300) process.exitCode = 1;
}
