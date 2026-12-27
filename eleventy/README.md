# @birchseek/eleventy-plugin

An [Eleventy](https://www.11ty.dev) plugin that checks the SEO of each page when you build the site,
and writes `llms.txt`. Works with Eleventy 3.

```sh
npm install @birchseek/eleventy-plugin
```

```js
// eleventy.config.js
import birchseek from "@birchseek/eleventy-plugin";

export default function (eleventyConfig) {
  eleventyConfig.addPlugin(birchseek, { site: "https://example.com" });
}
```

In a CommonJS configuration, make the function `async` and use
`const { default: birchseek } = await import("@birchseek/eleventy-plugin")`.

## Checks

A build prints what to fix. `--serve` and `--watch` do not run the checks.

```text
[@birchseek/eleventy-plugin] Checked 4 pages: 3 errors, 2 warnings, 0 notices.

  /about/
    error   The page has no meta description.  (description-missing)
    error   The image "x.png" has no alt text.  (image-alt)
    error   The image "x.png" does not exist.  (link-broken)
    warning "Deep" is an h4 after an h1. Use an h2.  (heading-order)

  /blog/first/
    warning No source link for "The market grew 40% in 2025."  (figure-source)
```

It finds titles and descriptions that Google cuts (measured in pixels), missing descriptions, a
missing or second h1, heading levels that are left out, images with no alt text, broken internal
links, and figures with no source link in articles. The
[rules](https://github.com/birchseek/integrations/tree/main/checks#rules) are in `@birchseek/checks`.
Pages with `noindex` are left out. The checks need no account and send nothing anywhere.

```js
eleventyConfig.addPlugin(birchseek, {
  checks: { failOn: "error", exclude: ["/tags/**"] }, // or false
});
```

| Option | |
| --- | --- |
| `failOn` | `"error"`, `"warning"` or `"notice"` fails the build. The default never does |
| `rules` | a severity for a rule, or `"off"`: `{ "description-short": "off" }` |
| `exclude` | pages to leave out, as paths: `["/tags/**"]` |
| `articles` | the pages where each figure needs a source: `["/blog/*"]`. The default is each page that says it is an article, in `og:type` or in its structured data |
| `ignoreLinks` | internal links that are correct although the build has no page for them |

## llms.txt

With `site`, the build writes `llms.txt` with the name and description of each page, in a section for
each folder. It never replaces an `llms.txt` of your own.

```js
eleventyConfig.addPlugin(birchseek, {
  site: "https://example.com",
  llmsTxt: { title: "Acme", description: "Oak desks made to order.", exclude: ["/tags/**"] }, // or false
});
```

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com. MIT license.
