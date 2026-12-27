# Make app review

Checked on 2026-12-27 on
https://developers.make.com/custom-apps-documentation/app-review/prerequisites and
https://developers.make.com/custom-apps-documentation/app-review/request-app-review. Make reviews apps
from outside and gives them to all users. The service must not be in Make already. The other route,
[community apps](https://developers.make.com/custom-apps-documentation/community-apps/how-does-it-work),
is only for partners with a contract.

## App

| Field | Text |
| --- | --- |
| Name | `birchseek` |
| Label | BirchSeek |
| Description | Start SEO articles, approve their steps, and read articles, claims and search results. A paid BirchSeek plan is necessary. |
| Theme | `#2C6E49` |
| Language | English |
| Audience | Global |
| Logo | `store/logo-512.png` (512 x 512, black on transparent, as Make wants it) |

## Review form

| Field | Text |
| --- | --- |
| Author name | BirchSeek |
| Relationship to the vendor | The vendor of the software |
| Company name (ISV) | BirchSeek |
| Company logo | `store/company-logo.png` (1600 x 400, dark on transparent) |
| Support contact | BirchSeek, contact@birchseek.com |
| API documentation link | https://birchseek.com/docs/api/ |
| Software homepage | https://birchseek.com |
| Categories | Marketing, and the subcategory for content or SEO. Artificial Intelligence, and the subcategory for content |
| Test scenarios | Links from step 4 |
| Scenario with an API error | Link from step 4 |

## Steps

1. In Make, create an empty custom app with the name, label, theme and logo above.
2. Install **Make Apps Editor** in VS Code and make an API key in Make with `sdk-apps:read` and
   `sdk-apps:write`. Open `make/app`, right-click `makecomapp.json`, select **Deploy to Make > Deploy into
   another app**, and fill in the origin: the zone, `appId` `birchseek`, `appVersion` 1. Select **Deploy as
   new remote** for all components. Do not commit the origin or the key file.
3. Make a connection with a token that has all scopes. A wrong token must show an error.
4. Make the test scenarios, with a test project that has no personal data:
   - one with **Watch published articles**,
   - one or more with each other module, with the search modules at the end of a route,
   - one run of **Search keywords** with a limit above 100, to show the pages,
   - one that returns an API error, for example **Get an article** with a wrong ID.

   **Start an article** costs 28 credits, and **Approve a gate** needs a run that waits.
5. **Custom Apps > BirchSeek > Review (New) > Publish app**. This cannot be undone. Then **Prepare for
   review**, fill in the form, and run each scenario again just before **Submit for review**.

## Tests

- `npm test`: 6 tests. Each request is in the public OpenAPI document.
- 98 code files are valid against the schemas of the Make editor, and `makecomapp.json` too.
- `node test/live.js`: the requests of each module and each dropdown ran against a real BirchSeek API on
  a test server, through a small copy of Make's expression language.
- Not tested: Make itself. A Make account is necessary, so steps 3 and 4 are the first real run.
