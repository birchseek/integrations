# Joomla Extensions Directory

Site: https://extensions.joomla.org. The rules below were read on 2026-12-27.

## Form

| Field | Text |
| --- | --- |
| Title | BirchSeek |
| Version | 1.0.0 |
| Alias | birchseek |
| Primary category | Authoring & Content > Content Submission |
| Additional category | Site Management > SEO & Metadata |
| Type | Paid. The directory lists an extension that works only with a paid service as "Paid" (terms of service, 4.4) |
| Requires registration to download | No |
| License | GPLv2 or later |
| License link | https://github.com/birchseek/integrations/blob/main/joomla/plugin/LICENSE.txt |
| Extension types | Plugin |
| Joomla versions | 5, 6 |
| Download link | https://github.com/birchseek/integrations/releases/download/joomla-1.0.0/plg_system_birchseek-1.0.0.zip |
| Support link | https://github.com/birchseek/integrations/issues |
| Documentation link | https://github.com/birchseek/integrations/tree/main/joomla |
| Demo link | Empty |
| Git link | https://github.com/birchseek/integrations |
| Uses the Joomla update system | Yes |
| Update server link | https://raw.githubusercontent.com/birchseek/integrations/main/joomla/update.xml |
| Changelog link | https://raw.githubusercontent.com/birchseek/integrations/main/joomla/changelog.xml |
| Developer link | https://birchseek.com |
| Developer email | contact@birchseek.com |
| Tags | content, seo, structured data, webhook |
| Logo | `listing-image-1200x525.png` |
| Images | `screenshot-1-settings.png`, `screenshot-2-new-articles.png`, `screenshot-3-article.png`, `screenshot-4-page.png` |

The name in the package is "System - BirchSeek". That is the form that the directory asks for a
plugin: "{type} - {name}".

### Intro text

Receives articles from BirchSeek and saves them as Joomla articles, with images, tags, SEO fields and structured data. A paid BirchSeek plan is necessary.

### Description

BirchSeek writes SEO articles and checks each factual claim against the page it cites. This plugin
receives each approved article and saves it as a Joomla article.

What it saves:

- Title, alias, intro text and full text, with tables and YouTube videos.
- The featured image as the intro image and the full article image, with alt text.
- The images of the text, in your media folder.
- Browser page title and meta description.
- Tags. A tag that does not exist is made.
- Structured data (JSON-LD) in the head of the article page.
- Open Graph tags and a canonical link, when the page has none. You can turn this off.

You select the author, the category and the status of new articles. The default status is
Unpublished, so that you read each article first.

When BirchSeek refreshes an article, the plugin updates the same Joomla article. It keeps the status,
author, category, alias and tags that you set.

Each request must have a valid signature. The plugin gets images from api.birchseek.com and makes no
other external request. It has no tracking.

This plugin needs a BirchSeek account with a paid plan. See https://birchseek.com/pricing/. Your site
must use https.

## Test instructions for the reviewer

1. Install the package. Open **System > Manage > Plugins > System - BirchSeek**.
2. Type a secret, for example `whsec_test`. On **New articles**, select an author and a category. Set
   the plugin to **Enabled** and save.
3. You do not need an account to test. The repository has a script that sends a signed article, as
   BirchSeek does. It needs Node.js 20 or later:

   ```sh
   git clone https://github.com/birchseek/integrations && cd integrations
   node tools/deliver.mjs --url https://YOUR-SITE/index.php/birchseek/deliver --secret whsec_test --event article
   ```

4. The article is in **Content > Articles**. **Last delivery** in the plugin shows the result.

JEDChecker 3.4.0 gives 0 errors. It gives one warning, "IFRAME element" in `ArticleBody.php`: this is
the pattern that finds the YouTube embed and lets the filter take out all other frames.

## Steps

1. Make an account at https://extensions.joomla.org and confirm the email.
2. Open **Profile > Submit extension**. Fill in the form with the text above.
3. Save. The state is "pending" until the team reviews it. At most 3 listings can wait at a time.

## Package

`./build.sh` in `joomla/` makes `dist/plg_system_birchseek-1.0.0.zip`. The released file is at the
download link above.
