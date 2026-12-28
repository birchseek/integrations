# BirchSeek

Receives articles from [BirchSeek](https://birchseek.com) and saves them as Drupal content.

BirchSeek writes SEO articles and checks each claim against its source. Article delivery needs a paid
BirchSeek plan. This module makes an endpoint on your site, checks the signature of each delivery and
saves the article in the content type and fields that you select.

For a full description, visit the [project page](https://www.drupal.org/project/birchseek). To report
a problem, use the [issue queue](https://www.drupal.org/project/issues/birchseek).

## Table of contents

- Requirements
- Recommended modules
- Installation
- Configuration
- What it saves
- Updates of an article
- This module or the Drupal connector
- Security
- Troubleshooting
- Maintainers

## Requirements

Drupal 10.5, 11.2 or 12, and a site that uses https. The module uses the File, Filter and Node modules
of Drupal core.

## Recommended modules

- [Metatag](https://www.drupal.org/project/metatag): add a Meta tags field to the content type, and
  the module saves the SEO title, the description and the social image there. For the social image,
  also turn on Metatag: Open Graph.

## Installation

Install as you would normally install a contributed Drupal module. For further information, see
[Installing Drupal Modules](https://www.drupal.org/docs/extending-drupal/installing-drupal-modules).

## Configuration

1. Go to **Configuration > Web services > BirchSeek**. You need the permission *Administer BirchSeek*.
2. In BirchSeek, add a **Webhook** connector with the endpoint URL from this page.
3. Paste the signing secret of the connector in the settings.
4. Select the status, the author, the content type and its fields. For the text format, select one
   that keeps tables, images and YouTube videos, such as Full HTML.
5. Save. Then click **Send a test** in BirchSeek.

The secret is in the state of the site, not in its configuration. A configuration export does not
have it, so save it again on each site.

## What it saves

| BirchSeek | Drupal |
| --- | --- |
| Title | Title |
| Address | URL alias from your pattern, for example `/blog/{slug}` |
| Text, tables, YouTube video | The text field |
| Summary | The summary of the text field, or another text field |
| Featured image with alt text | An image field, or a media field that takes images |
| Images in the text | Copies in `public://birchseek` |
| Tags | Terms of the vocabulary of the tags field. A term that does not exist is made |
| SEO title, description, social image | The Metatag field |
| Structured data | JSON-LD in the head of the page |

The text from BirchSeek starts with the title as an h1. The module takes this heading out, because the
page already has the title. It keeps a different h1.

Without the Metatag module, the page of the article gets the SEO title, the description and the Open
Graph tags directly.

## Updates of an article

BirchSeek sends an article again after a refresh. The module saves a new revision with the new title,
text, summary, images, SEO fields and structured data. It keeps the status, the author, the URL alias,
the tags and all other fields. When you delete the content, the next delivery makes it again.

With Content Moderation, new content starts in the state *Draft* or *Published*, as you selected, and
an update keeps the state.

## This module or the Drupal connector

BirchSeek can also write to Drupal through JSON:API, with no module. See the
[Drupal connector](https://birchseek.com/docs/drupal/).

- Use this module when you can install modules. You do not open JSON:API for write operations, you do
  not make a user with a password for BirchSeek, and the page gets the structured data.
- Use the connector when you cannot install modules, or when you want BirchSeek to sign in as a user
  with its own permissions.

Use one of them for a project. An article that the connector made is not updated by the module.

## Security

- A request needs a valid HMAC-SHA256 signature that is not older than 5 minutes.
- The text goes through the administrator HTML filter of Drupal core. It takes out scripts, frames and
  event attributes. Only YouTube embeds from `www.youtube-nocookie.com` stay.
- The module gets images from `api.birchseek.com` only: https, no redirects, 10 MB at most, and only
  WebP, PNG, JPEG, GIF or AVIF. It makes no other external request.
- The settings page does not show the saved secret.

## Troubleshooting

**Last delivery** on the settings page shows the result of the last article. Errors are in **Reports >
Recent log messages**.

- `401`: the secret is not the one of this connector, or the clock of the server is wrong.
- Tables or videos do not show: the text format takes them out. Select another one.
- An image still has an `api.birchseek.com` address: the copy failed. The next delivery tries again.

## Maintainers

BirchSeek, <https://birchseek.com>, contact@birchseek.com
