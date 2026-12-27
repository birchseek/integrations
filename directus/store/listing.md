# Directus Marketplace

There is no form. The Directus registry reads npm every few hours and lists a package with the keyword
`directus-extension` and the fields `directus:extension.type` and `.host`. Rules checked on 2026-12-28:
https://directus.com/docs/guides/extensions/marketplace/publishing

By default the Marketplace lists app types and sandboxed API types. This package is an `interface`,
which is an app type.

| Field | Source | Text |
| --- | --- | --- |
| Title | the package name, without the scope and `directus-extension-` | SEO Check |
| Description | `package.json` | Check the title, description, headings, alt texts and figures of an article while you write it. |
| Type | `package.json` | Interface |
| Versions | `package.json` | `^11.0.0 \|\| ^12.0.0` |
| License | `package.json` | MIT |
| Page | `README.md` | images come from raw.githubusercontent.com, which Directus allows |
| Author | the npm account | public email on GitHub equal to the npm email shows the GitHub profile |

## Steps

1. `@birchseek/checks` 0.1.4 must be on npm. The build puts it in the bundle.
2. `cd directus && npm ci && npm publish`. The `prepack` script builds it.
3. After some hours, search for "SEO Check" in the Marketplace of a Directus project. The registry
   answers at https://registry.directus.io/extensions?search=birchseek.

A wrong or removed listing: marketplace@directus.com.

## Tests

`npm test` runs the unit tests. `test/run.sh VERSION PORT` runs the extension in a real Directus and
checks the item form in a browser. Tested with 11.0.0 and 12.8.0.
