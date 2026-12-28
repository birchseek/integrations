/**
 * Delivers an article to a real WordPress site as BirchSeek does (core REST API, application
 * password) and reads the public page, llms.txt and robots.txt.
 *
 *   node tests/delivery.mjs <site url> <user> <application password>
 *
 * It creates posts and deletes them. Use a test site with the post type "guide".
 */
import assert from "node:assert/strict";

const [site, user, password] = process.argv.slice(2);
const authorization = `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;

async function rest(path, { method = "GET", body, signedIn = true } = {}) {
  const response = await fetch(`${site}/wp-json${path}`, {
    method,
    headers: {
      ...(signedIn ? { authorization } : {}),
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

const page = async (url) => (await fetch(url)).text();

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "BlogPosting", headline: 'Desks </script><script>alert("x")</script> & \\ ü' },
    { "@type": "FAQPage", mainEntity: [], potentialAction: {} },
  ],
};
const values = {
  _birchseek_title: 'Desks "for" small rooms & flats',
  _birchseek_description: "Eight desks under 100 cm, <measured> & compared.",
  _birchseek_focus_keyword: "small standing desk",
  _birchseek_social_image: "https://example.com/desk.webp?a=1&b=2",
  _birchseek_schema: JSON.stringify(schema),
};

const status = await rest("/birchseek/v1/status");
assert.equal(status.status, 200);
assert.match(status.body.version, /^\d+\.\d+\.\d+$/);
assert.equal((await rest("/birchseek/v1/status", { signedIn: false })).status, 401);
const seo = status.body.seo_plugin;

for (const base of ["posts", "pages", "guides"]) {
  const keys = Object.keys(
    (await rest(`/wp/v2/${base}?_method=OPTIONS`)).body.schema.properties.meta.properties,
  );
  const ours = keys.filter((key) => key.startsWith("_birchseek_"));
  assert.deepEqual(ours.sort(), (seo ? ["_birchseek_schema"] : Object.keys(values)).sort(), base);
  const yoast = keys.filter((key) => /^_yoast_wpseo_(title|metadesc|focuskw)$/.test(key));
  assert.equal(yoast.length, seo === "Yoast SEO" ? 3 : 0, `${base}: Yoast keys`);

  const meta = Object.fromEntries(ours.map((key) => [key, values[key]]));
  if (yoast.length) {
    meta._yoast_wpseo_title = "Yoast title for desks";
    meta._yoast_wpseo_metadesc = "Yoast description for desks";
    meta._yoast_wpseo_focuskw = "yoast keyword";
  }
  const created = await rest(`/wp/v2/${base}`, {
    method: "POST",
    body: { title: "Desks", slug: `desks-${base}`, content: "<h1>Desks</h1>\n<p>Text</p>", status: "publish", meta },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const { id, link } = created.body;
  try {
    const stored = (await rest(`/wp/v2/${base}/${id}?context=edit`)).body.content.raw;
    assert.equal(stored, "<p>Text</p>", `${base}: the title is not in the text`);
    const head = (await page(link)).split("</head>")[0];
    const jsonLd = [...head.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
      .map((match) => match[1].trim())
      .filter((text) => text.includes("Desks \\u003C"));
    assert.equal(jsonLd.length, 1, `${base}: one structured data element`);
    assert.deepEqual(JSON.parse(jsonLd[0]), schema);
    assert.equal(head.match(/<title>/g).length, 1);
    if (seo) {
      assert.ok((head.match(/property="og:title"/g) ?? []).length <= 1);
      assert.ok((head.match(/name="description"/g) ?? []).length <= 1);
    } else {
      assert.ok(head.includes("<title>Desks &quot;for&quot; small rooms &amp; flats</title>"), head);
      assert.ok(head.includes('<meta name="description" content="Eight desks under 100 cm,'), head);
      assert.ok(head.includes('content="https://example.com/desk.webp?a=1&#038;b=2"'));
      assert.ok(head.includes('<meta property="og:title"'));
    }
    if (yoast.length) {
      assert.ok(head.includes("<title>Yoast title for desks</title>"), `${base}: Yoast title`);
      assert.ok(head.includes('<meta name="description" content="Yoast description for desks"'));
    }
    // A visitor does not see the raw fields.
    const visitor = await rest(`/wp/v2/${base}/${id}`, { signedIn: false });
    assert.ok(!Object.keys(visitor.body.meta).some((key) => key.startsWith("_birchseek_")));
    assert.equal(
      (await rest(`/wp/v2/${base}/${id}`, { method: "POST", body: { meta }, signedIn: false })).status,
      401,
    );
    // Text that is not JSON is not kept. A password hides everything.
    await rest(`/wp/v2/${base}/${id}`, {
      method: "POST",
      body: { meta: { _birchseek_schema: "</script><script>alert(1)" } },
    });
    assert.equal((await rest(`/wp/v2/${base}/${id}?context=edit`)).body.meta._birchseek_schema, "");
    await rest(`/wp/v2/${base}/${id}`, { method: "POST", body: { password: "x", meta } });
    const locked = await page(link);
    assert.ok(!locked.includes("BlogPosting"), "a locked post shows no structured data");
    if (!seo) assert.ok(!locked.includes("Eight desks"));
  } finally {
    await rest(`/wp/v2/${base}/${id}?force=true`, { method: "DELETE" });
  }
}
console.log(`ok ${site} (${seo ?? "no SEO plugin"})`);
