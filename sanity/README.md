# BirchSeek for Sanity

A plugin for [Sanity Studio](https://www.sanity.io) and a receiver for your server:

- An SEO check in a panel next to the document. It finds a title or description that Google cuts, a
  missing description, a second h1, heading levels that are left out, images with no alt text, and
  figures with no source link. It updates while you type. It runs in your browser, needs no account
  and sends nothing to other servers.
- A receiver that saves the articles that [BirchSeek](https://birchseek.com) writes as draft documents,
  with Portable Text and image assets. This part needs a paid BirchSeek plan.

![The SEO check next to a document in Sanity Studio](https://raw.githubusercontent.com/birchseek/integrations/main/sanity/store/document.png)

## Install

```sh
npm install @birchseek/sanity-plugin
```

```ts
// sanity.config.ts
import { seoCheck } from "@birchseek/sanity-plugin";

export default defineConfig({
  // ...
  plugins: [
    structureTool(),
    seoCheck({
      documents: [
        {
          type: "post",
          fields: { title: "title", body: "body", slug: "slug", excerpt: "excerpt" },
        },
      ],
    }),
  ],
});
```

Open a document of that type and select **SEO check** at the top of the form.

Works with Sanity Studio 6 and 7.

## Fields

`fields` has the path of the field for each part of an article. A dot goes into an object.

| Part | Field in your schema |
| --- | --- |
| `title` | `string` |
| `body` | Portable Text, or a text field with Markdown or HTML |
| `slug` | `slug` |
| `excerpt` | `text` or `string` |
| `keyword` | `string`. The check tells which places do not have it |
| `metaTitle`, `metaDescription` | `string` or `text`, for example `seo.title` |
| `cover`, `metaImage` | `image`, used by the receiver |
| `tags` | array of `string`, used by the receiver |
| `author` | `string`, used by the receiver |
| `date` | `datetime`, used by the receiver |
| `schema` | `text` for the structured data (JSON-LD), used by the receiver |

Only `title` and `body` are necessary. When the meta title or the meta description is empty, the check uses
the title or the excerpt.

Each entry of `documents` can also have:

- `titleSuffix`: text that your site adds to each title, for example `" | Acme"`. It counts toward the
  width.
- `titleIsHeading: false`: the text has its own h1.
- `altField`: the field of an image with its alt text. The default is `alt`.

## Receive articles

The receiver runs in a server route, for example in Next.js:

```ts
// app/api/birchseek/route.ts
import { createSanityReceiver } from "@birchseek/sanity-plugin/receiver";
import { createClient } from "@sanity/client";

const client = createClient({
  projectId: "your-project",
  dataset: "production",
  apiVersion: "2026-12-01",
  token: process.env.SANITY_WRITE_TOKEN,
  useCdn: false,
});

export const POST = createSanityReceiver({
  client,
  secret: process.env.BIRCHSEEK_SECRET,
  type: "post",
  fields: { title: "title", body: "body", slug: "slug", excerpt: "excerpt", cover: "mainImage" },
  url: (post) => `https://example.com/blog/${(post.slug as { current: string }).current}`,
});
```

1. In [Sanity Manage](https://www.sanity.io/manage), make an API token with the role **Editor** and save it as
   `SANITY_WRITE_TOKEN` on your server.
2. In BirchSeek, add a **Webhook** connector with the address of the route. BirchSeek shows the signing
   secret once. Save it as `BIRCHSEEK_SECRET`.
3. Click **Send a test** in BirchSeek.

The function takes a web `Request` and returns a `Response`. It uses only web standards and is tested on
Node and Cloudflare Workers. For Express, use `toNodeHandler` from `@birchseek/receiver/node`.

| Option | |
| --- | --- |
| `publish` | `true` publishes a new document at once. The default saves a draft |
| `url` | gives the public address of a document, which BirchSeek checks after you publish |
| `values` | gives the other fields of a new document, for example an author reference |
| `altField` | the field of an image that gets the alt text. `null` leaves it out |
| `tableType` | the type of a table in the body, for example `"table"` with `@sanity/table`. Without it each row is a paragraph |
| `bodyFormat` | `"markdown"` when the body is a text field |
| `onError` | gets each error. The default writes it to the console |

How an article is stored:

- The id of the document is `birchseek-` and the id of the article.
- Images become assets of your dataset. An update does not upload them again. A video becomes a link.
- The body does not have the opening h1 that repeats the title.
- BirchSeek sends an article again after a refresh. The update replaces the title, body, excerpt, images,
  SEO fields and structured data. It keeps the slug, author, tags, date and status.
- When a published document has a draft with changes, the update joins the draft and waits for you.
- A second document with the same slug gets `-2`.
- One document with the id `birchseek.deliveries` keeps the last 100 deliveries. Visitors cannot read it.

`toPortableText(html, options)` from the same entry does the conversion alone.

## Security

The receiver checks an HMAC-SHA256 signature over the raw body and refuses a request older than 5 minutes.
Images come only from `api.birchseek.com`. The package collects no data.

## Help

Open an [issue](https://github.com/birchseek/integrations/issues) or write to contact@birchseek.com.

MIT license.
