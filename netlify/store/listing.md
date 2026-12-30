# Netlify plugin directory

The build plugins in the Netlify interface come from `site/plugins.json` in
https://github.com/netlify/plugins. Its guidelines still describe a pull request, but no plugin from
outside Netlify was merged after 2023, and such pull requests stay open with no answer from a
maintainer. A plugin on npm works without the directory, with `netlify.toml`.

The pull request needs a public deploy log of the version. Entry:

```json
{
  "author": "birchseek",
  "description": "Check the SEO of each page after the build: titles, descriptions, headings, alt texts and broken links.",
  "name": "BirchSeek SEO Check",
  "package": "@birchseek/netlify-plugin-seo-check",
  "repo": "https://github.com/birchseek/integrations/tree/main/netlify",
  "version": "0.1.1"
}
```

The name of a package must start with `netlify-plugin-`, also after a scope, and must be the `name` in
`manifest.yml`.

## Tests

- `sh netlify/test/run.sh VERSION` builds `test/site` with one version of `@netlify/build` (30.0.0 and
  37.11.4 pass) and compares the log, the summary and `llms.txt`.
- On Netlify: zip `test/site` and send it as `zip` to `POST /api/v1/sites/SITE_ID/builds`.
