# Docusaurus directories

Rules checked on 2026-12-28.

## docusaurus.community plugin directory

Form: https://github.com/DocusaurusCommunity/website/issues/new?template=add-plugin.yml. A bot makes the
pull request from it. It needs a GitHub account only.

| Field | Text |
| --- | --- |
| Title | [Plugin] BirchSeek SEO Check |
| Plugin name | BirchSeek SEO Check |
| Plugin ID | `birchseek.seo-check` |
| Description | Checks the SEO of each page at build time: titles, descriptions, headings, alt texts, links and figures with no source. |
| Website / Repository URL | https://github.com/birchseek/integrations/tree/main/docusaurus |
| Source code URL | https://github.com/birchseek/integrations/tree/main/docusaurus |
| Author | birchseek |
| Preview image URL | leave empty |
| Status | maintained |
| Minimum Docusaurus version | 3.0.0 |
| Tags | utility, seo |
| npm package name(s) | `@birchseek/docusaurus-plugin` |
| Checklist | both |

## Docusaurus discussions

The Docusaurus site points to
https://github.com/meta/docusaurus/discussions/new?category=plugins-themes-presets-and-libs.

Title: `@birchseek/docusaurus-plugin: SEO checks at build time`

> This plugin reads the built HTML of each page and prints what to fix: titles and descriptions that
> Google cuts, missing descriptions, a second h1, skipped heading levels, images with no alt text, broken
> links, and figures with no source. `failOn: "error"` fails the build. It works with Docusaurus 3, checks
> each language of the site, and sends nothing anywhere.
>
> https://github.com/birchseek/integrations/tree/main/docusaurus

## Steps

1. Publish `@birchseek/checks` 0.1.5 first.
2. `cd docusaurus && npm publish`. The `prepack` script builds it.
3. Send the form, then the discussion.

## Tests

`npm run test:docusaurus -w docusaurus` builds a site in two languages with Docusaurus 3.0.0 (React 18,
webpack 5.88) and the newest version 3 (3.10.2, React 19), and compares the report.
