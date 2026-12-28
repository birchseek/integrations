# BirchSeek for Strapi

A [Strapi 5](https://strapi.io) plugin with two parts:

- **SEO check.** A panel next to each entry finds a title or description that Google cuts, a missing
  description, a second h1, heading levels that are left out, images with no alt text, and figures
  with no source link. It updates while you type. It runs in your browser, needs no account and sends
  nothing anywhere.
- **Articles from [BirchSeek](https://birchseek.com).** A signed endpoint receives the articles that
  BirchSeek writes and saves them as drafts. This part needs a paid BirchSeek plan.

Tested with Strapi 5.12 and 5.68, on SQLite.

## Install

```sh
npm install @birchseek/strapi-plugin
```

```js
// config/plugins.js
module.exports = {
  birchseek: { enabled: true },
};
```

Run `npm run build` and start Strapi again.

## Set up the SEO check

Open **Settings > BirchSeek**, choose the content type of your articles, and check the fields that
the plugin found. Save. Then open an entry of that type.

The body can be a Blocks field, a Markdown field, or a custom field with an HTML editor such as
CKEditor. A component with `metaTitle` and `metaDescription` is found on its own.

## Receive articles

1. Copy the address in **Settings > BirchSeek**. In BirchSeek, add a **Webhook** connector with it.
2. Paste the signing secret that BirchSeek shows once, and save.
3. Click **Send a test** in BirchSeek.

Your Strapi must be on the internet over HTTPS.

| Article | Entry |
| --- | --- |
| title, slug, excerpt, tags, author, date | the fields that you chose. A second entry with the same slug gets `-2` |
| body | Blocks, Markdown or HTML, as the field needs, without the opening h1 that repeats the title. Blocks has no tables and no videos, so a table row becomes a paragraph and a video becomes a link |
| images | files in the media library, with their alt texts |
| SEO title, description, image, keyword, structured data | the SEO component, or the fields that you chose |
| language | the locale of the entry, when the content type is localized |

- New entries are drafts. You can choose **Published** in the settings. When a required field is empty,
  the entry stays a draft and **Last delivery** says why.
- BirchSeek sends an article again after a refresh. The update replaces the title, body, excerpt, image
  and SEO fields. It keeps the status, slug, author, tags and date.
- A text that is longer than its field allows is cut at a word.

## Security

The endpoint checks an HMAC-SHA256 signature over the raw body and refuses a request older than 5
minutes. The signing secret is encrypted with the `encryptionKey` or the `apiToken.salt` of your admin
configuration, and the admin panel never shows it. When you change that key, paste the secret again.
Images come only from `api.birchseek.com`. The settings have their own permissions in **Roles**.

The plugin collects no data.

## Help

Open an [issue](https://github.com/birchseek/integrations/issues) or write to contact@birchseek.com.

MIT license.
