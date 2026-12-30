# @birchseek/netlify-plugin-seo-check

A [Netlify](https://www.netlify.com) build plugin that checks the SEO of each page in the publish
folder after the build, and prints what to fix in the deploy log. It works with each tool that writes
HTML files, needs no BirchSeek account and sends nothing to BirchSeek.

```sh
npm install --save-dev @birchseek/netlify-plugin-seo-check
```

```toml
# netlify.toml
[[plugins]]
  package = "@birchseek/netlify-plugin-seo-check"
```

`netlify build` runs it on your computer.

## Checks

The deploy log has the report. The deploy summary of the classic Netlify interface has it too. The new
interface shows no summary.

```text
Checked 4 pages: 3 errors, 2 warnings, 0 notices.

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
Pages with `noindex` are left out.

A link to a redirect in `netlify.toml` or `_redirects` and a link to `/.netlify/` are correct. When a
framework renders pages in a function, a link can go to a page that is not in the publish folder, so
broken links are not reported.

## Settings

```toml
[[plugins]]
  package = "@birchseek/netlify-plugin-seo-check"

  [plugins.inputs]
    failOn = "error"
    exclude = ["/tags/**"]

    [plugins.inputs.rules]
      description-short = "off"
```

| Input | |
| --- | --- |
| `failOn` | `"error"`, `"warning"` or `"notice"` fails the build. The default never does |
| `rules` | a severity for a rule, or `"off"` |
| `exclude` | pages to leave out, as paths: `["/tags/**"]` |
| `articles` | the pages where each figure needs a source: `["/blog/*"]`. The default is each page that says it is an article, in `og:type` or in its structured data |
| `ignoreLinks` | internal links that are correct although the publish folder has no page for them, for example the path of a function of your own |
| `site` | the address of the site. The default is the main address of the project on Netlify |
| `llmsTxt` | `true` writes `llms.txt`, a list of the pages with their descriptions. It never replaces an `llms.txt` of your own |

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com. MIT license.
