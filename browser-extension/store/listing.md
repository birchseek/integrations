# Store listing: BirchSeek SEO Check 1.0.0

Build: `npm ci && npm run build`

- Chrome and Edge: `dist/birchseek-seo-check-chromium-1.0.0.zip`
- Firefox: `dist/birchseek-seo-check-firefox-1.0.0.zip`

## Fields for all three stores

Name: `BirchSeek SEO Check`

Short description (from the manifest, 132 characters at most in Chrome):

> Check the page you are on for SEO problems, in your browser. See what is wrong and how to correct it.

Description:

> Click the icon to check the page you are on. Each finding says what is wrong and how to correct it. The check runs in your browser and needs no account.
>
> What it reads:
>
> - Title and description: the width in pixels, and where Google cuts them on a computer and a phone.
> - Indexing: canonical link, robots tag, X-Robots-Tag header, and the robots.txt rules for Google.
> - Content: the heading outline, images without alt text, the page language and the phone setup.
> - Links: internal, external and nofollow. Press a button to find the links on the same site that lead to an error.
> - Shared links: the Open Graph and X tags, with a preview of the card.
> - Structured data: the JSON-LD types on the page, and the place of a parse error.
> - Languages: hreflang codes, addresses and the link to the page itself.
> - AI crawlers: which of 25 crawlers robots.txt lets in, such as OAI-SearchBot, PerplexityBot and ClaudeBot, and whether the site has llms.txt.
> - Scripts: the text and tags that are not in the HTML that the server sends. Most AI crawlers do not run scripts.
>
> Copy all findings as Markdown with one button, for a ticket or an AI assistant.
>
> Access: the extension reads a tab only when you click its icon. It has no access to other tabs or sites, no analytics and no background script. It sends nothing to BirchSeek. A link at the end opens the site audit on birchseek.com if you want to check the whole site.
>
> Limits: Google publishes no pixel limits, so the widths are working figures. The link check does not ask other sites.
>
> The source code is public under the MIT license.

Homepage: https://birchseek.com
Support address: contact@birchseek.com
Support site: https://github.com/birchseek/integrations/issues
Privacy policy: https://github.com/birchseek/integrations/blob/main/browser-extension/PRIVACY.md
License: MIT
Language: English
Mature content: no

Notes for the reviewer:

> No account is necessary. Open any public web page, for example https://en.wikipedia.org/wiki/Search_engine_optimization, and click the icon. Open "Links" and press the button to check links. The code is not bundled or minified. On browser pages and in the store itself the popup says that it cannot read the page.

## Chrome Web Store

1. Developer Dashboard, New item, upload the Chromium zip.
2. Store listing: the description above. Category: Developer Tools. Language: English.
3. Graphic assets: `images/icon-128.png`, the five `images/screenshot-*.png` in order, small promo tile `images/tile-440x280.png`, marquee promo tile `images/tile-1400x560.png`.
4. Privacy, single purpose:

   > Check the web page in the current tab for SEO problems and show how to correct them.

5. Privacy, justification for `activeTab`:

   > The user clicks the icon to check the page in the current tab. activeTab gives access to that tab only, and only after the click, so the extension needs no host permission.

6. Privacy, justification for `scripting`:

   > After the click, chrome.scripting.executeScript runs one packaged function in the tab. It reads the HTML of the page, and requests the same page, robots.txt and llms.txt from the same site. A second function requests the page's own links when the user presses the link check button.

7. Privacy, remote code: "No, I am not using remote code".
8. Privacy, data usage: select no data type. Select the three certifications.
9. Privacy policy: the address above.
10. Distribution: public, all regions, no payments.
11. Test instructions: the notes for the reviewer.

## Firefox Add-ons

1. Submit a New Add-on, "On this site", upload the Firefox zip. Platform: Firefox (not Android).
2. "Do you use tools that process your code?": No. The package holds the source as it is written.
3. Name, summary (the short description) and description as above. Categories: Web Development, Search Tools.
4. Support email and website, license MIT, privacy policy: the text of `PRIVACY.md`.
5. Notes to reviewer: the notes above.
6. After the first upload, add the icon and the five screenshots under "Edit Product Page".

The manifest states that the add-on collects no data (`data_collection_permissions`: `none`).

## Microsoft Edge Add-ons

1. Partner Center, Edge, Create new extension, upload the Chromium zip.
2. Availability: public, all markets.
3. Properties: category Developer tools, website https://birchseek.com, support contact contact@birchseek.com, no mature content.
4. Privacy: single purpose, both justifications, "No, I am not using remote code", no data type, the certifications and the privacy policy address, as for Chrome.
5. Store listing, English: the description above, logo `images/logo-300.png`, small tile `images/tile-440x280.png`, large tile `images/tile-1400x560.png`, the five screenshots.
6. Search terms (7, 13 words): `seo`, `meta tags`, `seo checker`, `broken links`, `structured data`, `open graph preview`, `robots.txt`
7. Notes for certification: the notes for the reviewer.

## Changelog

1.0.0: First version.
