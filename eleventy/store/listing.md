# Eleventy community plugins

List: https://www.11ty.dev/docs/plugins/community/. Rules checked on 2026-12-28. An entry is a JSON file
in `src/_data/plugins/` of https://github.com/11ty/11ty-website, added with a pull request to `main`.
The page also links to a search of npm for `eleventy-plugin`, which finds the package by its keyword.

File `src/_data/plugins/eleventy-plugin-birchseek.json`:

```json
{
	"npm": "@birchseek/eleventy-plugin",
	"author": "birchseek",
	"description": "Checks the SEO of each page at build time and writes `llms.txt`."
}
```

`author` is a GitHub user name.

Pull request title: `Add @birchseek/eleventy-plugin`

> Adds a plugin that reads the built pages and prints what to fix: titles and descriptions that Google
> cuts, headings, alt texts, broken links and figures with no source. It can also write `llms.txt`.

## Steps

1. Publish `@birchseek/checks` 0.1.5 first.
2. `cd eleventy && npm publish`. The `prepack` script builds it.
3. Open the pull request.

## Tests

`npm run test:eleventy -w eleventy` builds a site with Eleventy 3.0.0 and the newest version 3 (3.2.0),
and compares the report and `llms.txt`. The same test passed with 4.0.0-alpha.13.
