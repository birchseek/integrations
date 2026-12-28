# BirchSeek for Umbraco

Receives articles from [BirchSeek](https://birchseek.com) and saves them as Umbraco documents. BirchSeek
writes SEO articles and checks each claim against its source. Article delivery needs a paid BirchSeek
plan.

Umbraco 17 LTS (17.9 or later) and Umbraco 19. Your site must use https. Umbraco 18 does not work with this
package: use the connector, or upgrade to 19.

## Install

```sh
dotnet add package BirchSeek.Umbraco
```

1. In the backoffice, open **Settings > BirchSeek** and copy the endpoint URL.
2. In BirchSeek, add a **Webhook** connector with that URL. BirchSeek shows a signing secret.
3. In Umbraco, paste the secret. Select the document type, the parent page and the properties, and save.
4. In BirchSeek, click **Send a test**.

## What it saves

| BirchSeek | Umbraco | Editor of the property |
| --- | --- | --- |
| Title | Document name, and a title property if you select one | Textstring, Textarea |
| Text, tables, images, YouTube video | Text | Rich Text or Markdown |
| Excerpt | Excerpt | Textstring, Textarea |
| Featured image | Featured image | Media Picker |
| Tags | Tags | Tags |
| Author | Author | Textstring, Textarea |
| Publish date | Publish date | Date Picker with time, or the newer date editors |
| SEO title and description | SEO title, SEO description | Textstring, Textarea |
| Address | `umbracoUrlName`, when the document type has it. Without it, Umbraco makes the URL from the title | Textstring |
| Structured data | JSON-LD in the head of the page | |

The text from BirchSeek starts with the title as an h1. The package takes this heading out, because the
page already has the title. It keeps a different h1.

Only the text property is necessary. Images go to the media folder **BirchSeek**.

The package puts the structured data in the page of the document. Your templates need no change. It also
adds the meta description, the canonical link and the Open Graph tags that the page does not have. Turn
off **Add missing meta tags** to stop this. It does not change the `<title>` of the page.

A document type that varies by culture gets the language of the article, or the default language.

New articles are drafts. Turn on **Publish at once** to change this.

## Updates of an article

BirchSeek sends an article again after a refresh. The package then replaces the title, the text, the
excerpt, the images, the SEO properties and the structured data. It keeps the status, the author, the
tags, the publish date, the URL name, the parent page and each other property. A published document is
published again. A document in the recycle bin stays there. When you delete it for good, the next
delivery makes it again.

## This package or the Umbraco connector

BirchSeek also has an [Umbraco connector](https://birchseek.com/docs/umbraco/) that writes through the
Management API. Use one of the two for a site.

Use this package when:

- You do not want to give an API user to an external service. BirchSeek gets no access to your site.
- You want the video player in the text, and the structured data and meta tags in the page without a
  change in your templates.

Use the connector when:

- You cannot install a NuGet package or deploy the site.
- The site runs Umbraco 15, 16 or 18.

## Security

- A request needs a valid HMAC-SHA256 signature that is not older than 5 minutes.
- Scripts, event attributes and frames are taken out of the text. Only YouTube players from
  `www.youtube-nocookie.com` stay. Umbraco's own `IHtmlSanitizer` runs too.
- The package downloads images from `api.birchseek.com` only: https, no redirects, 10 MB at most, and only
  WebP, PNG, JPEG, GIF or AVIF. It makes no other external request.
- The signing secret is encrypted with the data protection keys of the site, and the backoffice does not
  show it. When the site loses these keys, for example after a move to another server, type the secret
  again.
- The dashboard needs access to the **Settings** section.

## Problems

**Last delivery** on the dashboard shows the result of the last article. Umbraco writes the details to its
log.

- `401`: the secret is not the one of this connector, or the clock of the server is wrong.
- "Umbraco refused to publish": a mandatory property has no value. Select a property for it, or make it
  optional.
- An image still has an `api.birchseek.com` address: the copy failed. The next delivery tries again.

## Development

```sh
dotnet run --project tests/BirchSeek.Umbraco.Tests -f net10.0
dotnet pack src/BirchSeek.Umbraco -c Release
```

You need the .NET 10 and .NET 11 SDKs. The package file goes to `dist`. For a release, change the version
in `BirchSeek.Umbraco.csproj`, `ArticleReceiver.cs` and `umbraco-package.json`.

MIT.
