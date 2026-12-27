# SEO Check

Checks an article in the item form of [Directus](https://directus.com) while you write it. It finds:

- a title or a description that is missing, or that Google cuts, measured in pixels
- a second h1, an empty heading, or a heading level that is left out
- an image with no alt text
- a sentence with a figure, in a paragraph with no link to another site
- the places that do not have your keyword: title, description, slug, first paragraph and headings

It runs in your browser. It needs no account, makes no network requests and does not change the item.

![The item form with the list of problems](https://raw.githubusercontent.com/birchseek/integrations/main/directus/store/form.png)

## Install

In Directus, go to **Settings > Marketplace** and search for "SEO Check". Or install the npm package
`@birchseek/directus-extension-seo-check` in your project and start Directus again.

Works with Directus 11 and 12.

## Set up

1. Go to **Settings > Data Model** and open the collection of your articles.
2. Select **Create Field**, then **SEO check** under **Presentation**.
3. Select the fields that have the title, the description, the slug, the keyword and the text. A field
   that you leave empty is not checked.

![The settings of the field](https://raw.githubusercontent.com/birchseek/integrations/main/directus/store/settings.png)

| Setting | |
| --- | --- |
| Text format | HTML or Markdown. **Automatic** looks at the text |
| Title suffix | text that your site adds to each title, for example ` \| Acme`. It counts toward the width |
| Title as the main heading | on when the page shows the title as its h1, so the text needs none |

Google publishes no pixel limits. 600 for a title and 990 for a description are working figures. The
check for figures does not tell if a figure is correct. The
[rules](https://github.com/birchseek/integrations/tree/main/checks#rules) are in `@birchseek/checks`.

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com, or an
[issue](https://github.com/birchseek/integrations/issues). MIT license.
