# @birchseek/vite-plugin

A [Vite](https://vite.dev) plugin that checks the SEO of each page after `vite build`, and writes
`llms.txt`. It reads the HTML that the build wrote, so it is for sites with prerendered pages. Works
with Vite 5 to 8, VitePress 1 and 2, and SvelteKit 2 and 3 with `@sveltejs/adapter-static`.

```sh
npm install --save-dev @birchseek/vite-plugin
```

```js
// vite.config.js
import birchseek from "@birchseek/vite-plugin";

export default {
  plugins: [birchseek({ site: "https://example.com" })],
};
```

In VitePress, the plugin goes into `vite.plugins`:

```js
// .vitepress/config.js
import birchseek from "@birchseek/vite-plugin";

export default {
  vite: { plugins: [birchseek({ site: "https://example.com" })] },
};
```

In SvelteKit, put it next to `sveltekit()` in `vite.config.js`.

## Checks

A build prints what to fix. The development server and `vite build --watch` do not run the checks.

```text
[@birchseek/vite-plugin] Checked 4 pages: 3 errors, 2 warnings, 0 notices.

  /about.html
    error   The page has no meta description.  (description-missing)
    error   The image "/x.png" has no alt text.  (image-alt)
    error   The image "/x.png" does not exist.  (link-broken)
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
birchseek({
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
birchseek({
  site: "https://example.com",
  llmsTxt: { title: "Acme", description: "Oak desks made to order.", exclude: ["/tags/**"] }, // or false
});
```

## The folder of the pages

The plugin reads the output folder of Vite or VitePress, and `build` for SvelteKit. When
`adapter-static` has another folder in `pages`, set the same one in the plugin:

```js
birchseek({ folder: "public" });
```

The plugin does not see pages that a tool writes after Vite ends. A page that is made in the browser,
as in a single-page app, has no text in its HTML, so the report says that its h1 is missing.

It uses hooks and settings of Vite, so it does not run in Rollup or Rolldown.

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com. MIT license.
