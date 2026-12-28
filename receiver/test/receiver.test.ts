import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { mock, test } from "node:test";

import { copyImages, type RemoteImage } from "../src/images.ts";
import {
  createReceiver,
  jsonLd,
  memoryStore,
  VERSION,
  verifySignature,
  withoutHeading,
  type ArticleEvent,
} from "../src/index.ts";

const SECRET = "whsec_test";
const event = JSON.parse(
  readFileSync(new URL("../../fixtures/article.json", import.meta.url), "utf8"),
) as ArticleEvent;
const bytes = (text: string) => new TextEncoder().encode(text);
const now = () => Math.floor(Date.now() / 1000);
const mac = (t: number, body: string, secret = SECRET) =>
  createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");

function post(body: unknown, id?: string) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const t = now();
  const headers: Record<string, string> = { "x-birchseek-signature": `t=${t},v1=${mac(t, raw)}` };
  if (id) headers["x-birchseek-delivery-id"] = id;
  return new Request("https://example.com/", { method: "POST", headers, body: raw });
}

test("the signature", async () => {
  const t = now();
  const good = mac(t, "body");
  const verify = (header: string | null, secret: string | undefined = SECRET, body = "body") =>
    verifySignature(bytes(body), header, secret);
  assert.equal(await verify(`t=${t},v1=${good}`), true);
  assert.equal(await verify(`t=${t}, v1=${mac(t, "x")}, v1=${good}`), true);
  assert.equal(await verify(`t=${t},v1=${good}`, SECRET, "other"), false);
  assert.equal(await verify(`t=${t},v1=${good}`, "whsec_other"), false);
  assert.equal(await verifySignature(bytes("body"), `t=${t},v1=${good}`, ""), false);
  assert.equal(await verify(`t=${t + 1},v1=${good}`), false);
  assert.equal(await verify(`t=${t - 301},v1=${mac(t - 301, "body")}`), false);
  assert.equal(await verify(`t=${t + 400},v1=${mac(t + 400, "body")}`), false);
  for (const bad of [null, "", "t=,v1=", `v1=${good}`, `t=${t}`, `t=${t},v1=zz`, `t=NaN,v1=${good}`]) {
    assert.equal(await verify(bad), false, String(bad));
  }
});

test("the answers", async () => {
  let calls = 0;
  const receive = createReceiver({
    secret: async () => SECRET,
    store: memoryStore(2),
    onArticle: () => ({ id: ++calls, status: "draft" }),
  });
  const send = async (body: unknown, id?: string) => {
    const response = await receive(post(body, id));
    return [response.status, await response.json()];
  };
  assert.deepEqual(await send({ event: "ping" }), [
    200,
    { ok: true, receiver: `@birchseek/receiver/${VERSION}` },
  ]);
  assert.deepEqual(await send({ ...event, test: true }), [200, { ok: true, test: true }]);
  assert.equal((await send("{no"))[0], 400);
  assert.equal((await send("null"))[0], 400);
  assert.equal((await send({ ...event, article: { id: "1" } }))[0], 400);
  assert.equal(calls, 0);

  assert.deepEqual(await send(event, "a"), [200, { ok: true, id: "1", status: "draft" }]);
  assert.deepEqual(await send(event, "a"), [200, { ok: true, id: "1", status: "draft" }]);
  await send(event, "b");
  await send(event, "c");
  // The store keeps two answers.
  assert.deepEqual(await send(event, "a"), [200, { ok: true, id: "4", status: "draft" }]);
});

test("a failure answers 500, tells no detail and is not remembered", async () => {
  const errors: unknown[] = [];
  let fail = true;
  const receive = createReceiver({
    secret: SECRET,
    store: memoryStore(),
    onError: (error) => errors.push(error),
    onArticle: () => {
      if (fail) throw new Error("password=1");
      return { id: 1, status: "published" };
    },
  });
  const response = await receive(post(event, "a"));
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /password/);
  assert.equal(errors.length, 1);
  fail = false;
  assert.equal((await receive(post(event, "a"))).status, 200);
});

test("no secret answers 401", async () => {
  const receive = createReceiver({ secret: undefined, onArticle: () => assert.fail() });
  assert.equal((await receive(post({ event: "ping" }))).status, 401);
});

test("the version is the one in package.json", () => {
  const file = readFileSync(new URL("../package.json", import.meta.url), "utf8");
  assert.equal(JSON.parse(file).version, VERSION);
});

test("the structured data cannot close its script element", () => {
  assert.equal(jsonLd({ schema: { a: "</script>" } }), '{"a":"\\u003c/script>"}');
  assert.equal(jsonLd({}), null);
});

test("the body without its heading", () => {
  const { article } = event;
  assert.ok(withoutHeading(article).markdown.startsWith("A team that"));
  assert.ok(withoutHeading(article).html.startsWith("<p>A team that"));
  const headed = {
    ...article,
    title: "Tom's <b> & C#",
    markdown: "\n# tom's &lt;b> & C# #\n\n## A\n",
    html: "<h1>Tom's &lt;b&gt; &amp; c#</h1>\n<h2>A</h2>",
  };
  assert.equal(withoutHeading(headed).markdown, "## A\n");
  assert.equal(withoutHeading(headed).html, "<h2>A</h2>");
  const other = { ...headed, title: "Other" };
  assert.deepEqual(withoutHeading(other), other);
  const later = { ...headed, title: "A", markdown: "## A\n", html: "<h2>A</h2>" };
  assert.deepEqual(withoutHeading(later), later);
});

test("images are copied", async () => {
  const inline = event.article.images![0]!;
  const article = {
    ...event.article,
    html: `${event.article.html}<img alt="a &amp; b" src="https://api.birchseek.com/m/x.webp"><img src="https://evil.example/x.webp"><a href="${inline.url}2">x</a>`,
  };
  const seen: RemoteImage[] = [];
  const copy = await copyImages(article, async (image) => {
    seen.push(image);
    if (image.url.endsWith("/x.webp")) throw new Error("disk full");
    return `/media/$&${image.key}.webp`;
  });
  assert.deepEqual(seen.map((i) => i.alt), [article.featured_image!.alt, inline.alt, "a & b"]);
  assert.equal(copy.featured_image!.url, `/media/$&${article.featured_image!.sha256}.webp`);
  assert.ok(copy.html.includes(`/media/$&${inline.sha256}.webp`));
  assert.ok(copy.markdown.includes(`/media/$&${inline.sha256}.webp`));
  assert.ok(copy.html.includes("https://api.birchseek.com/m/x.webp"));
  assert.ok(copy.html.includes(`${inline.url}2`));
});

test("only an image of the right kind and size is fetched", async (t) => {
  t.after(() => mock.restoreAll());
  const load = async (response: Response) => {
    mock.method(globalThis, "fetch", async () => response);
    let result: Awaited<ReturnType<RemoteImage["load"]>> = null;
    await copyImages({ ...event.article, images: [] , html: "" }, async (image) => {
      result = await image.load();
      return null;
    });
    return result as Awaited<ReturnType<RemoteImage["load"]>>;
  };
  const type = (value: string) => ({ headers: { "content-type": value } });
  const good = await load(new Response("abc", type("image/webp; q=1")));
  assert.equal(good?.extension, "webp");
  assert.equal(good?.bytes.length, 3);
  assert.equal(await load(new Response("<svg>", type("image/svg+xml"))), null);
  assert.equal(await load(new Response(null, { status: 302, headers: { location: "/" } })), null);
  assert.equal(await load(new Response(new Uint8Array(10485761), type("image/png"))), null);
});
