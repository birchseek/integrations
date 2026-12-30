# @birchseek/checks

SEO checks for an article in Markdown, MDX or HTML. They run on the text only, in Node, in a browser
or at the edge, and send nothing anywhere.

```sh
npm install @birchseek/checks
```

```js
import { check, position } from "@birchseek/checks";
import { parseMarkdown } from "@birchseek/checks/markdown";

const source = await readFile("post.mdx", "utf8");
for (const { rule, severity, message, at } of check(parseMarkdown(source, { mdx: true }))) {
  const { line } = at ? position(source, at.start) : { line: 1 };
  console.log(`${line} ${severity} ${rule}: ${message}`);
}
```

## Rules

| Rule | Default | Finds |
| --- | --- | --- |
| `title-missing` | error | no title |
| `title-width` | warning | a title wider than 600 px in the font of Google's results |
| `description-missing` | error | no meta description |
| `description-width` | warning | a description wider than 990 px |
| `description-short` | notice | a description narrower than 330 px |
| `h1-missing` | error | no main heading |
| `h1-multiple` | error | more than one main heading |
| `heading-empty` | warning | a heading with no text |
| `heading-order` | warning | a level that is left out, for example an h4 after an h2 |
| `image-alt` | error | an image with no alt text. `<img alt="">` marks a decorative image and passes. An empty text in `![](a.png)` does not |
| `link-broken` | error | an internal link, an image or a `#fragment` with no target |
| `figure-source` | warning | a sentence with a figure, in a paragraph with no link to another site and no footnote |

Google publishes no pixel limits. 600 and 990 are working figures. `figure-source` finds
percentages, amounts of money, large numbers, ratios and survey results. It does not check that a
figure is correct.

## Reading a text

- `parseMarkdown(source, options)` from `@birchseek/checks/markdown` reads YAML or TOML frontmatter,
  GitHub Markdown and MDX. `titleFields` and `descriptionFields` name the frontmatter fields, and a
  dot goes into an object: `seo.title`. Set `titleIsHeading: true` when the site prints the title as
  the h1.
- `parseHtml(html)` from `@birchseek/checks/html` reads a page or a piece of HTML. In a page it reads
  the prose and the headings of `main` or `article`. `isArticle` tells if the page says that it is an
  article.
- Any other source can build the `Document` object itself: a title, a description, and lists of
  headings, images, links and blocks of prose. The type has a comment on each field.

## Options of `check(document, options)`

- `rules`: a severity for a rule, or `"off"`: `{ "figure-source": "off" }`.
- `titleSuffix`: text that the site adds to each title, for example `" | Acme"`.
- `site`: the address of the site. A link to its host is internal.
- `exists(href)`: tells if an internal address exists. Without it, only `#fragment` links in the same
  document are checked.

A finding has `rule`, `severity`, `message`, `at` (offsets in the source) and `target` (the kind and
the index of the part of the document).

## The keyword

`findKeyword(document, "standing desk", "standing-desk-guide")` tells if the title, the description, the
address, the first paragraph and a heading have the keyword.

## A post in an editor

`@birchseek/checks/post` checks a Markdown or MDX file and gives a fix where only one is possible. It
needs Node, because it looks for the files that the post links to.

```js
import { checkPost, isPost } from "@birchseek/checks/post";

for (const { message, at, fix } of checkPost({ source, mdx: false, folder: "content/blog" }, { read: {}, check: {} })) {
  console.log(message, fix?.title); // fix.text replaces the text at fix.at
}
```

`isPost(path)` tells if a file is in a folder named `content`, `blog`, `posts`, `_posts`, `_drafts`,
`articles` or `news`. `include` and `exclude` take other globs.

## A built site

`@birchseek/checks/site` checks the HTML that a site generator wrote. It needs Node.

```js
import { checkSite, readSite, writeLlmsTxt } from "@birchseek/checks/site";

const site = await readSite({ folder: "dist", paths: ["/", "/blog/first/"], url: "https://example.com" });
await writeLlmsTxt(site, {}, console.log);
checkSite(site, { failOn: "error" }, console.log);
```

`checkSite` prints what to fix on each page and also finds internal links with no target. `reportSite`
returns the same report as text. `findPages("dist")` gives the path of each HTML file. `rules` is as
above. `exclude`, `articles` and `ignoreLinks` are lists of paths such as `/tags/**`. `figure-source`
runs only on pages in `articles`, or by default on pages that say they are an article.

## Widths

`measureAt(20)(text)` gives the width of a text in 20 px Arial, with kerning, as a browser measures
it. `fit(text, SURFACES.phoneTitle)` gives what a reader sees and what is lost.

Made by [BirchSeek](https://birchseek.com). MIT license.
