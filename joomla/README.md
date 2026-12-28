# BirchSeek for Joomla

A system plugin that receives articles from [BirchSeek](https://birchseek.com) and saves them as
Joomla articles. BirchSeek writes SEO articles and checks each claim against its source. Article
delivery needs a paid BirchSeek plan.

Joomla 5.4 and 6, PHP 8.1 or later, MySQL, MariaDB or PostgreSQL. Your site must use https.

## Install

1. Download `plg_system_birchseek-<version>.zip` from the
   [releases](https://github.com/birchseek/integrations/releases?q=joomla).
2. In Joomla, go to **System > Install > Extensions** and upload the file.
3. Go to **System > Manage > Plugins** and open **System - BirchSeek**.
4. In BirchSeek, add a **Webhook** connector with the endpoint URL from the plugin.
5. Paste the signing secret in the plugin. On the **New articles** tab, select the status, the author
   and the category. Set the plugin to **Enabled** and save.
6. In BirchSeek, click **Send a test**.

Joomla shows new versions in **System > Update > Extensions**.

## What it saves

| BirchSeek | Joomla |
| --- | --- |
| Title | Title |
| Address | Alias. A taken alias gets a number |
| First paragraph | Intro text, before "Read more" |
| Other text, tables, YouTube video | Full text |
| Featured image and alt text | Intro image and full article image |
| Images in the text | Copies in `images/birchseek` |
| SEO title | Browser page title |
| SEO description | Meta description |
| Tags | Tags. A tag that does not exist is made |
| Structured data | JSON-LD in the head of the article page |

The text from BirchSeek starts with the title as an h1. The plugin takes this heading out, because the
page already has the title. It keeps a different h1.

On the pages of these articles, the plugin also adds Open Graph tags and a canonical link when the
page has none. Turn off **Social and canonical tags** when an SEO extension makes them.

## Updates of an article

BirchSeek sends an article again after a refresh. The plugin then replaces the title, the text, the
images, the SEO fields and the structured data. It keeps the status, the author, the category, the
alias, the tags and the other options that you set. An article in the trash stays there. When you
delete an article for good, the next delivery makes it again.

With workflows on, a new article starts in the first stage of your workflow.

## Security

- A request needs a valid HMAC-SHA256 signature that is not older than 5 minutes.
- Joomla's filter takes scripts, frames and event attributes out of the text. Only YouTube embeds from
  `www.youtube-nocookie.com` stay.
- The plugin downloads images from `api.birchseek.com` only: https, no redirects, 10 MB at most, and
  only WebP, PNG, JPEG, GIF or AVIF. It makes no other external request.
- The settings page does not show the saved secret.

Uninstall removes the plugin and its two tables. Your articles and images stay.

## Problems

**Last delivery** in the plugin shows the result of the last article. To log each error, turn on
**Log Almost Everything** in the plugin **System - Debug**.

- `401`: the secret is not the one of this connector, or the clock of the server is wrong.
- `404`: the plugin is disabled.
- An image still has an `api.birchseek.com` address: the copy failed. The next delivery tries again.

## Development

```sh
composer install
composer test
composer lint
./build.sh
```

`build.sh` makes `dist/plg_system_birchseek-<version>.zip` and prints its SHA-256. For a release,
change the version in `plugin/birchseek.xml`, `plugin/src/Webhook/Receiver.php`, `changelog.xml` and
`update.xml`, put the SHA-256 in `update.xml`, and add the file to a GitHub release with the tag
`joomla-<version>`.

GPL-2.0-or-later.
