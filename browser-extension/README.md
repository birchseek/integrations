# BirchSeek SEO Check for Chrome, Edge and Firefox

Click the icon to check the page you are on. The check runs in your browser and needs no account.
Each finding says what is wrong and how to correct it, and one button copies them all as Markdown.

It reads:

- the title and description, with their width in pixels and the place where Google cuts them
- the canonical link, the robots tag, the `X-Robots-Tag` header and robots.txt for Google
- headings, image alt texts, the page language and the phone setup
- internal, external and nofollow links, and on request the ones that lead to an error
- Open Graph and X tags, with a preview
- JSON-LD types and parse errors, and hreflang links
- the 25 AI crawlers that robots.txt can keep out, and llms.txt
- text that is on the page only after scripts run

## Limits

- The link check asks only addresses of the same origin as the page. Other sites do not tell a page
  how they answer, and the extension asks for no wider access.
- Google publishes no pixel limits. 600 pixels for a title and 990 for a description are working
  figures.
- In Firefox, a page whose content policy forbids requests to its own site cannot be compared with
  the HTML that its server sends. The report then says "Not known" there.

## Permissions

`activeTab` gives access to the tab when you click the icon. `scripting` runs the function that
reads the page. There is no host permission and no background script. See [PRIVACY.md](PRIVACY.md).

## Build

There is no bundler: `src/` ships as it is written, and only the manifest differs. You need Node 22
or later and `zip`.

```sh
npm ci
npm run build   # dist/birchseek-seo-check-chromium-1.0.0.zip and -firefox-1.0.0.zip
npm run lint    # Mozilla's addons-linter
npm run types
npm test        # needs `npx playwright install chromium`
```

`FIREFOX=/path/to/firefox GECKODRIVER=/path/to/geckodriver node --test test/popup.test.js` runs the
popup test in Firefox. `node scripts/images.mjs` makes the store images again.

The lowest versions are Chrome and Edge 125 and Firefox 153 (the current ESR).
