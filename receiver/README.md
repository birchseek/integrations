# @birchseek/receiver

Receives the articles that [BirchSeek](https://birchseek.com) sends to a site by webhook. It checks
the signature, answers tests and repeated deliveries, and gives your code a typed article.

It has no dependencies and uses only web standards, so it runs on Node 20 and newer, Cloudflare
Workers, Deno, Bun and Vercel. Article delivery needs a paid BirchSeek plan.

```sh
npm install @birchseek/receiver
```

```js
import { createReceiver } from "@birchseek/receiver";

export const receive = createReceiver({
  secret: process.env.BIRCHSEEK_SECRET,
  onArticle: async (article) => {
    // The first delivery creates the entry. A later one with the same id updates it.
    const post = await savePost({ key: article.id, title: article.title, html: article.html });
    return { id: post.id, status: "draft", url: `https://example.com/blog/${post.slug}` };
  },
});
```

`receive` takes a web `Request` and returns a `Response`. In BirchSeek, add a **Webhook** connector
with the address of your route. BirchSeek shows the signing secret once: save it as
`BIRCHSEEK_SECRET`. Then click **Send a test**.

## Servers

```js
// Next.js: app/api/birchseek/route.js
export const POST = receive;

// Hono
app.all("/api/birchseek", (c) => receive(c.req.raw));

// Cloudflare Workers. `env.BIRCHSEEK_SECRET` is the secret.
export default { fetch: (request, env) => createReceiver({ secret: env.BIRCHSEEK_SECRET, onArticle })(request) };

// Express. Mount it before express.json(), because the signature needs the raw body.
import { toNodeHandler } from "@birchseek/receiver/node";
app.all("/api/birchseek", toNodeHandler(receive));

// Fastify
import { birchseek } from "@birchseek/receiver/fastify";
app.register(birchseek, { url: "/api/birchseek", receive });
```

## Answers

| Delivery | Answer |
| --- | --- |
| no secret, a wrong signature, or one older than 300 seconds | `401` |
| a body that is not a known event | `400` |
| not a `POST` | `405` |
| a ping or a test event | `200`, and `onArticle` is not called |
| an article | `200` with what `onArticle` returned |
| an error in `onArticle` | `500`. BirchSeek sends the article again after 1, 5, 30, 120 and 360 minutes |

Return `status: "published"` with the `url` when the article is live. BirchSeek then starts its index
checks for that address.

## Repeated deliveries

BirchSeek sends a delivery again when it gets no `2xx` answer in 30 seconds. With a `store`, a
delivery that you already handled gets the same answer and does not call `onArticle`:

```js
import { createReceiver, memoryStore } from "@birchseek/receiver";
createReceiver({ secret, onArticle, store: memoryStore() });
```

`memoryStore` lives in one process. On a serverless platform, give an object with `get(id)` and
`set(id, answer)`, for example a KV namespace:

```js
const store = {
  get: (id) => env.KV.get(id),
  set: (id, answer) => env.KV.put(id, answer, { expirationTtl: 86400 }),
};
```

## The article

The type `Article` has all fields. The [webhook reference](https://birchseek.com/docs/webhook/)
explains them.

- The body starts with the title as an h1. `withoutHeading(article)` removes it, in Markdown and in
  HTML. Use it when your page prints `article.title` as the heading. A different h1 stays.
- `jsonLd(article)` gives the structured data as safe text for a
  `<script type="application/ld+json">` element, or `null`.
- `verifySignature(rawBody, header, secret)` is the check alone.

## Images

Images have public BirchSeek addresses. To keep copies on your site:

```js
import { copyImages } from "@birchseek/receiver/images";

const copy = await copyImages(article, async (image) => {
  const file = await image.load(); // { bytes, mime, extension }, or null
  if (!file) return null; // keeps the BirchSeek address
  return upload(`${image.key}.${file.extension}`, file.bytes); // returns the new address
});
```

`image.key` is the hash of the file, so you can look for a copy before you call `load()`. Files come
only from `api.birchseek.com` over HTTPS, with no redirects, 10 MB and 10 seconds at most, and only as
WebP, PNG, JPEG, GIF or AVIF.

MIT license.
