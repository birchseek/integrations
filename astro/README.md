# @birchseek/astro

An [Astro](https://astro.build) integration that checks the SEO of your built pages, writes
`llms.txt`, and can receive articles from [BirchSeek](https://birchseek.com). The checks and
`llms.txt` need no account and send nothing anywhere.

Works with Astro 5, 6 and 7.

```sh
npx astro add @birchseek/astro
```

Or install `@birchseek/astro` and add it to `astro.config.mjs`:

```js
import birchseek from "@birchseek/astro";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://example.com",
  integrations: [birchseek()],
});
```

## Checks

`astro build` reads the HTML of each page and prints what to fix:

```text
[@birchseek/astro] Checked 4 pages: 3 errors, 3 warnings, 0 notices.

  On many pages
    error   The link to "/gone/" goes to a page that does not exist.  (link-broken)
            /, /about/, /blog/first/ and 1 more

  /about/
    error   The page has no meta description.  (description-missing)
    error   The image "x.png" has no alt text.  (image-alt)
    warning "Deep" is an h3 after an h1. Use an h2.  (heading-order)

  /blog/first/
    warning No source link for "The market grew 40% in 2025."  (figure-source)
```

It finds titles and descriptions that Google cuts (measured in pixels), missing descriptions, a
missing or second h1, heading levels that are left out, images with no alt text, broken internal
links, and figures with no source link in articles. The
[rules](https://github.com/birchseek/integrations/tree/main/checks#rules) are in
`@birchseek/checks`. Pages with `noindex` and pages that a server renders on demand are left out.

```js
birchseek({
  checks: {
    failOn: "error", // fails the build. The default never does
    rules: { "description-short": "off", "figure-source": "error" },
    exclude: ["/tags/**"],
    articles: ["/blog/*"], // where each figure needs a source
    ignoreLinks: ["/app/**"], // addresses that another server answers
  },
});
```

Without `articles`, a page counts as an article when it says so in `og:type` or in its structured
data. Links that Astro redirects or a `_redirects` file answers are correct. `checks: false` turns
the checks off.

## llms.txt

The build writes `llms.txt` with the name and description of each page, in a section for each folder.
It needs `site` in the Astro config, and it never replaces an `llms.txt` of your own in `public/`.

```js
birchseek({
  llmsTxt: { title: "Acme", description: "Oak desks made to order.", exclude: ["/tags/**"] }, // or false
});
```

## Receive articles from BirchSeek

This part needs a paid BirchSeek plan. If your site is in a GitHub repository, BirchSeek's GitHub
connector opens a pull request with each article and you do not need this endpoint.

```js
birchseek({ receive: { handler: "./src/birchseek.ts" } });
```

1. The endpoint is `/api/birchseek`. In production it needs an
   [adapter](https://docs.astro.build/en/guides/on-demand-rendering/).
2. In BirchSeek, add a **Webhook** connector with the address of the endpoint. BirchSeek shows the
   signing secret once.
3. Save it as the environment variable `BIRCHSEEK_SECRET` (in development, in `.env`) and click
   **Send a test**.

In `astro dev`, the endpoint writes each article and its images to the content folder. A server in
production cannot change your repository, so there it calls the function that you give in `handler`:

```ts
// src/birchseek.ts
import type { ArticleHandler } from "@birchseek/astro";

const store: ArticleHandler = async ({ article, path, render }) => {
  // On an update, give the present file. Fields that a person changed stay as they are.
  const previous = await readFromRepository(article.id);
  const { content, images, draft } = await render(previous?.content);
  await commit([{ path: previous?.path ?? path, content }, ...images]);
  return { id: article.id, status: draft ? "draft" : "published" };
};
export default store;
```

| Option | Default | |
| --- | --- | --- |
| `route` | `/api/birchseek` | the path of the endpoint |
| `handler` | | the module that stores a post in production |
| `folder` | `src/content/blog` | the folder of the content collection. Images go to `images/` in it |
| `format` | `md` | `md` or `mdx` |
| `publish` | `false` | `false` writes `draft: true` in a new post |
| `fields` | | other names for the frontmatter fields, or `false` to leave one out |

The fields are `title`, `description`, `date` (`pubDate`), `updated` (`updatedDate`), `image`
(`heroImage`), `imageAlt` (`heroImageAlt`), `author`, `tags`, `metaTitle` and `schema`, with the
default names in brackets. `birchseekId` keeps the id of the article, so that an update finds the
post. An update keeps `draft`, the author, the tags, the date and all other fields.

The text has no opening h1 when that h1 repeats the title. Print `title` as the heading of the page.

Your pages must leave out drafts:

```js
const posts = await getCollection("blog", ({ data }) => !data.draft);
```

`schema` is the structured data of the article. Print it in the head of the post:

```astro
---
import { jsonLd } from "@birchseek/receiver";
const data = jsonLd(post.data);
---
{data && <script is:inline type="application/ld+json" set:html={data} />}
```

MIT license.
