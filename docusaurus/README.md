# @birchseek/docusaurus-plugin

A [Docusaurus](https://docusaurus.io) plugin that checks the SEO of each page when you build the site.
Works with Docusaurus 3.

```sh
npm install @birchseek/docusaurus-plugin
```

```js
// docusaurus.config.js
export default {
  plugins: [["@birchseek/docusaurus-plugin", { failOn: "error" }]],
};
```

`docusaurus build` reads the HTML of each page and prints what to fix:

```text
[@birchseek/docusaurus-plugin] Checked 3 pages: 3 errors, 2 warnings, 0 notices.

  /docs/intro
    warning "Deep" is an h4 after an h1. Use an h2.  (heading-order)

  /docs/sizes
    error   The image "/file.png" has no alt text.  (image-alt)
    error   The image "/file.png" does not exist.  (link-broken)
    error   The link to "/docs/none" goes to a page that does not exist.  (link-broken)
    warning The title is 813 px wide and Google shows about 600. It cuts "shared flat | Northfield Desk".  (title-width)
```

It finds titles and descriptions that Google cuts (measured in pixels), missing descriptions, a
missing or second h1, heading levels that are left out, images with no alt text, broken internal
links, and figures with no source link in articles. The
[rules](https://github.com/birchseek/integrations/tree/main/checks#rules) are in `@birchseek/checks`.
Pages with `noindex` are left out. The checks need no account and send nothing anywhere.

| Option | |
| --- | --- |
| `failOn` | `"error"`, `"warning"` or `"notice"` fails the build. The default never does |
| `rules` | a severity for a rule, or `"off"`: `{ "description-short": "off" }` |
| `exclude` | pages to leave out, as paths: `["/tags/**"]` |
| `articles` | the pages where each figure needs a source: `["/blog/*"]`. The default is each page that says it is an article, in `og:type` or in its structured data |
| `ignoreLinks` | internal links that are correct although the build has no page for them |

Each language of the site gets its own report. A link to a page in another language is not checked.

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com. MIT license.
