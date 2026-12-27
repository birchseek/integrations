# Astro integrations library

The library (https://astro.build/integrations) reads npm each week. It lists a package with the
keyword `astro-integration` or `withastro`, so there is no form. Rules checked on 2026-12-27.

| Field | Source | Text |
| --- | --- | --- |
| Name | `package.json` | `@birchseek/astro` |
| Description | `package.json` | Checks the SEO of each page at build time, writes llms.txt, and receives articles from BirchSeek into a content collection. |
| Category | keywords `seo` and `performance` | Performance + SEO |
| Repository, homepage | `package.json` | https://github.com/birchseek/integrations/tree/main/astro |

## Steps

1. Publish `@birchseek/checks` and `@birchseek/receiver` first. This package depends on them.
2. `cd astro && npm publish`. The `prepack` script builds it.
3. Optional: to show the logo, open an issue in https://github.com/withastro/astro.build with the
   avatar. The other fields need no issue.

## Tests

`npm test -w astro` runs the unit tests. `npm run test:astro -w astro` builds a site with Astro 5, 6
and 7 and sends the delivery suite to its development and production servers.
