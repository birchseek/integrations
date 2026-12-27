# Strapi Community marketplace

Form: https://community.strapi.io/submit/plugin (needs a sign-in). Rules checked on 2026-12-27: the
package is on npm, MIT license, `@strapi/strapi` as a peer dependency, Design System 2, a settings
page, no name that suggests that Strapi made it, and a short description of 50 to 150 characters.
There is no rule for the package name. The plugin itself must work for free: the SEO check does, and
the texts say that article delivery needs a paid plan.

| Field | Text |
| --- | --- |
| Name | BirchSeek |
| npm package | `@birchseek/strapi-plugin` |
| Repository | https://github.com/birchseek/integrations/tree/main/strapi |
| Short description | Checks the SEO of an entry while you write it, and receives articles from BirchSeek as drafts. |
| Category | SEO |
| Strapi version | 5 |
| Logo | `logo-160x160.png` (`logo-512x512.png` when the form asks for a larger one) |
| Screenshots | `entry.png`, `settings.png`, `receive.png` (1440 x 900) |
| Support | contact@birchseek.com |

Long description: use the README. Privacy:

> The SEO check runs in the browser and sends nothing. The endpoint receives articles from BirchSeek
> and fetches their images from api.birchseek.com. The plugin collects no data.

Note for the reviewer:

> The SEO check needs no account: choose a content type in Settings > BirchSeek and open an entry. To
> test the endpoint, save the secret `whsec_review`, clone the repository and run
> `node tools/deliver.mjs --url http://localhost:1337/api/birchseek/articles --secret whsec_review --suite`.

## Steps

1. Publish: `cd strapi && npm ci && npm publish`. It builds and verifies the package first.
2. Sign in, open the form, fill in the fields and send it. The review takes about 7 working days.

## Tests

`npm test` runs the unit tests. `test/run.sh` runs the plugin in a real Strapi, sends the delivery
suite and reads the entries.
