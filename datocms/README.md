# SEO Check

Checks a record in [DatoCMS](https://www.datocms.com) while you write it. The sidebar panel finds:

- a title or a description that is missing, or that Google cuts, measured in pixels
- a second h1, an empty heading, or a heading level that is left out
- an image with no alt text
- a sentence with a figure, in a paragraph with no link to another site
- the places that do not have your keyword: title, description, slug, first paragraph and headings

It runs in your browser. It needs no account and no permissions, sends nothing to other servers and does
not change the record.

![The panel next to a record](https://raw.githubusercontent.com/birchseek/integrations/main/datocms/docs/preview.png)

## Install

In your project, go to **Configuration > Plugins**, search for "SEO Check" and install it. The panel is then
in the sidebar of each model, and nothing more is necessary.

## Which fields it reads

| Part | Field |
| --- | --- |
| Title and description | the SEO field. When it is empty: the title field and the excerpt field in the settings of the model |
| Text | Structured Text, Modular Content, or a text field with HTML or Markdown, with the blocks and images in it |
| Slug | the slug field |
| Keyword | a string field with the API key `keyword`, `keyphrase`, `focus_keyword` or `focus_keyphrase` |

A localized field is read in the language that is open. An image without an alt text of its own counts with
the default alt text of its asset.

## Settings

| Setting | |
| --- | --- |
| Title suffix | text that your site adds to each title, for example ` \| Acme`. It counts toward the width |
| The page shows the title as its h1 | on by default, so the text needs no h1 |
| Model | select a model to choose its fields or to hide the panel |

Google publishes no pixel limits. 600 for a title and 990 for a description are working figures. The check
for figures does not tell if a figure is correct. The
[rules](https://github.com/birchseek/integrations/tree/main/checks#rules) are in `@birchseek/checks`.

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com, or an
[issue](https://github.com/birchseek/integrations/issues). MIT license.
