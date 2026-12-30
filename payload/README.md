# BirchSeek for Payload

A [Payload 3](https://payloadcms.com) plugin with two parts:

- An SEO check in the sidebar of each entry. It finds a title or description that Google cuts, a
  missing description, a second h1, heading levels that are left out, images with no alt text, and
  figures with no source link. It updates while you type. It runs in your browser, needs no account
  and sends nothing to other servers.
- A signed endpoint that receives the articles that [BirchSeek](https://birchseek.com) writes and
  saves them as drafts. This part needs a paid BirchSeek plan.

![The SEO check in the edit view of Payload](https://raw.githubusercontent.com/birchseek/integrations/main/payload/store/entry.png)

## Install

```sh
npm install @birchseek/payload-plugin
```

```ts
// payload.config.ts
import { birchseek } from "@birchseek/payload-plugin";

export default buildConfig({
  // ...
  plugins: [
    birchseek({
      collection: "posts",
      fields: { title: "title", body: "content", slug: "slug" },
    }),
  ],
});
```

Then run `npx payload generate:importmap`. The plugin adds one hidden text field, `birchseekId`, to the
collection. With a SQL database, make a migration for it: `npx payload migrate:create`.

Works with Payload 3.62 and newer. Tested on Postgres and SQLite.

## Fields

`fields` has the path of the field for each part of an article. A dot goes into a group or a named tab.

```ts
fields: {
  title: "title",
  body: "content", // Lexical rich text, or a textarea or code field for Markdown
  slug: "slug",
  excerpt: "summary",
  cover: "heroImage",
  metaTitle: "meta.title",
  metaDescription: "meta.description",
  metaImage: "meta.image",
  tags: "tags", // text, text with hasMany, or json
  author: "byline",
  date: "publishedAt",
  keyword: "focusKeyword",
  schema: "structuredData", // json
},
```

Only `title` and `body` are necessary. The check uses the meta title and meta description, and the title
and the excerpt when those are empty. A path that does not exist stops Payload with a message that names
it.

## Receive articles

```ts
birchseek({
  collection: "posts",
  fields: { /* as above */ },
  secret: process.env.BIRCHSEEK_SECRET,
  uploads: "media",
  url: (post) => `https://example.com/blog/${post.slug}`,
}),
```

1. In BirchSeek, add a **Webhook** connector with the address
   `https://your-site.com/api/birchseek/articles`. When `routes.api` is not `/api`, use your own.
2. BirchSeek shows the signing secret once. Save it as `BIRCHSEEK_SECRET` and start Payload again.
3. Click **Send a test** in BirchSeek.

Your Payload must be on the internet over HTTPS.

| Option | |
| --- | --- |
| `secret` | the signing secret. Without it the endpoint answers `401` |
| `uploads` | the upload collection for the images. Without it images keep their BirchSeek address |
| `altField` | the field of `uploads` with the alt text. The default is `alt` |
| `publish` | `true` publishes a new entry at once. The default saves a draft |
| `url` | gives the public address of an entry, which BirchSeek checks after you publish |
| `values` | gives the other fields of a new entry: `(article) => ({ category: 3 })` |
| `seoCheck` | `false`, or `{ titleSuffix: " \| Acme", titleIsHeading: false }` |
| `disabled` | turns the plugin off and keeps its database field |

How an article is stored:

- Rich text uses only the features that your editor has. A table needs `EXPERIMENTAL_TableFeature`, and
  without it each row is a paragraph. A video becomes a link.
- The body does not have the opening h1 that repeats the title.
- BirchSeek sends an article again after a refresh. The update replaces the title, body, excerpt, images,
  SEO fields and structured data. It keeps the slug, author, tags, date and status.
- When an entry has changes that are not published, the update joins them and waits for you.
- A second entry with the same slug gets `-2`.
- When a required field is empty, an entry cannot go live, so it stays a draft and the log says why.
- An article in another language goes into that locale when you use localization.
- A collection without drafts has no unpublished state, so an article is public at once.

## Security

The endpoint checks an HMAC-SHA256 signature over the raw body and refuses a request older than 5 minutes.
Images come only from `api.birchseek.com`. The plugin collects no data.

## Help

Open an [issue](https://github.com/birchseek/integrations/issues) or write to contact@birchseek.com.

MIT license.
