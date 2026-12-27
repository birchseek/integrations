# @birchseek/nuxt

A [Nuxt](https://nuxt.com) module that checks the SEO of each page that the build generates. Works with
Nuxt 3.21 and 4.

```sh
npx nuxt module add @birchseek/nuxt
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ["@birchseek/nuxt"],
  birchseek: { failOn: "error" },
});
```

`nuxt generate`, and `nuxt build` with prerendered routes, print what to fix:

```text
[@birchseek/nuxt] Checked 3 pages: 2 errors, 2 warnings, 0 notices.

  /about
    error   The page has no meta description.  (description-missing)
    error   The image "/lost.png" has no alt text.  (image-alt)
    warning "Deep" is an h4 after an h1. Use an h2.  (heading-order)

  /blog/first
    warning No source link for "The market grew 40% in 2025."  (figure-source)
```

It finds titles and descriptions that Google cuts (measured in pixels), missing descriptions, a
missing or second h1, heading levels that are left out, images with no alt text, broken internal
links, and figures with no source link in articles. The
[rules](https://github.com/birchseek/integrations/tree/main/checks#rules) are in `@birchseek/checks`.
Pages with `noindex` are left out. The checks need no account and send nothing anywhere.

| Option | |
| --- | --- |
| `site` | the address of the site: `https://example.com`. A link to it is internal |
| `failOn` | `"error"`, `"warning"` or `"notice"` fails the build. The default never does |
| `rules` | a severity for a rule, or `"off"`: `{ "description-short": "off" }` |
| `exclude` | pages to leave out, as paths: `["/tags/**"]` |
| `articles` | the pages where each figure needs a source: `["/blog/*"]`. The default is each page that says it is an article, in `og:type` or in its structured data |
| `ignoreLinks` | internal links that are correct although the build has no page for them |

`nuxt build` makes a server that can answer an address with no file, so broken links are found with
`nuxt generate` only. Pages that a server renders on demand, and sites with `ssr: false`, are not
checked.

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com. MIT license.
