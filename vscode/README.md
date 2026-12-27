# BirchSeek SEO Check

Checks Markdown and MDX posts for SEO problems while you write. The problems are in the text, in the
Problems panel and as a count in the status bar. It works in the editor, needs no account and makes
no network requests.

![A post with underlined problems and the Problems panel](https://raw.githubusercontent.com/birchseek/integrations/main/vscode/store/images/screenshot-1-problems.png)

## Which files it checks

By default it checks `.md` and `.mdx` files in folders named `content`, `blog`, `posts`, `_posts`,
`_drafts`, `articles` and `news`. It leaves out README, CHANGELOG, CONTRIBUTING, LICENSE and similar
files. Change this with `birchseekSeo.include` and `birchseekSeo.exclude`.

To check any other Markdown file, run "BirchSeek SEO Check: Check This File" from the Command
Palette.

## Rules

| Rule | Severity | Finds |
| --- | --- | --- |
| `title-missing` | error | no title in the front matter or the text |
| `title-width` | warning | a title wider than 600 px in the font of Google's results |
| `description-missing` | error | no meta description |
| `description-width` | warning | a description wider than 990 px |
| `description-short` | notice | a description narrower than 330 px |
| `h1-missing` | error | no main heading |
| `h1-multiple` | error | more than one main heading. Quick fix: make it an h2 |
| `heading-empty` | warning | a heading with no text. Quick fix: remove it |
| `heading-order` | warning | a level that is left out. Quick fix: use the next level |
| `image-alt` | warning, or error for an HTML tag with no `alt` | an image with no alt text. Write `<img alt="">` for decoration |
| `link-broken` | error | a relative link or image to a file that does not exist, or a `#heading` that is not in the post. Quick fix: the one file or heading that differs only in letter case or in `.md` and `.mdx` |
| `figure-source` | warning | a sentence with a figure, in a paragraph with no link to another site and no footnote |

Google publishes no pixel limits, so 600 and 990 are working figures. `figure-source` does not check
that a figure is correct. Links such as `/blog/` and `../next-post/` are addresses of the built site
and are not checked.

## Settings

| Setting | What it does |
| --- | --- |
| `birchseekSeo.include` | Files to check, as glob patterns |
| `birchseekSeo.exclude` | Files to leave out |
| `birchseekSeo.titleFields` | Front matter fields with the title, best first. `seo.title` goes into an object |
| `birchseekSeo.descriptionFields` | Front matter fields with the description, best first |
| `birchseekSeo.titleSuffix` | Text that your site adds to each title. It counts toward the width |
| `birchseekSeo.titleIsHeading` | Whether your site shows the front matter title as the h1 |
| `birchseekSeo.site` | The address of your site. A link to it does not count as a source |
| `birchseekSeo.rules` | A severity for a rule, or `off` |

```json
{
  "birchseekSeo.include": ["**/src/pages/guides/**"],
  "birchseekSeo.titleSuffix": " | Acme",
  "birchseekSeo.rules": { "figure-source": "off" }
}
```

## Privacy

The extension collects nothing and sends nothing.

## Build

You need Node 22 or later.

```sh
npm ci
npm run checks    # builds ../checks, which this extension bundles
npm test
npm run package   # build/seo-check-1.0.0.vsix
npm run test:editor
```

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com. MIT license.
