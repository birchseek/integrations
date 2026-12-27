# Nuxt modules

Directory: https://nuxt.com/modules. Rules checked on 2026-12-28. An entry is a YAML file in
https://github.com/nuxt/modules, added with a pull request. An issue is not necessary.

1. Fork and clone the repository. Run `pnpm install`.
2. Run `pnpm sync birchseek "birchseek/integrations#main/nuxt"`. It reads `package.json` and writes
   `modules/birchseek.yml`. The package must be on npm.
3. Copy `icon.png` of the brand to `icons/birchseek.png` (or the SVG) and set the fields below.

```yaml
name: birchseek
description: Checks the SEO of each generated page. Finds long titles, missing descriptions, broken links, images with no alt text and figures with no source.
repo: birchseek/integrations#main/nuxt
npm: '@birchseek/nuxt'
icon: birchseek.svg
github: https://github.com/birchseek/integrations/tree/main/nuxt
website: https://github.com/birchseek/integrations/tree/main/nuxt
learn_more: ''
category: SEO
type: 3rd-party
maintainers:
  - name: BirchSeek
    github: birchseek
compatibility:
  nuxt: '>=3.21.0'
  requires: {}
```

Pull request title: `feat: add birchseek`. The template asks for one description, in your own words and not
AI-generated text:

> Checks the HTML of each generated page at the end of the build and prints what to fix for search
> engines. It can fail the build. It adds nothing to the site.

## Steps

1. Publish `@birchseek/checks` 0.1.5 first.
2. `cd nuxt && npm publish`. The `prepack` script builds it.
3. Open the pull request.

## Tests

`npm run test:nuxt -w nuxt` generates and builds a site with the newest Nuxt 3 (3.21.11) and Nuxt 4
(4.7.1), and compares the reports. Nuxt 3.16.0, 3.19.0 and 3.21.0 fail with the Nitro 2.14 that npm
installs for them today, also without this module.
