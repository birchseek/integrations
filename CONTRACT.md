# Receiver contract

BirchSeek sends each published article to a site as a signed HTTPS `POST`. The full reference is
https://birchseek.com/docs/webhook/. This file adds the rules that each receiver in this repository
follows, so that all of them behave the same way.

## Request

- Headers: `X-BirchSeek-Event` (`article.published` or `ping`), `X-BirchSeek-Signature`
  (`t=<unix seconds>,v1=<hex>`), `X-BirchSeek-Delivery-Id` (a UUID, the same on each retry).
- Signature: `HMAC-SHA256(secret, "{t}." + raw body)` as hex. The secret starts with `whsec_` and is
  used as it is, prefix included. Refuse a request when `|now - t|` is more than 300 seconds.
  Compare in constant time. Check the signature before you parse the body.
- `fixtures/article.json` is a full `article.published` body. Ignore fields you do not know.

## Rules

1. No secret saved, or a bad or stale signature: `401`. A body that is not valid: `400`. A method
   that is not `POST`: `405`. An error in the CMS: `500`, so that BirchSeek tries again.
2. `ping`: `200` with `{"ok": true, "receiver": "<name>/<version>"}`. Write nothing.
3. `"test": true` at the top level: check everything, write nothing, answer
   `{"ok": true, "test": true}`.
4. `article.id` is the key. The first delivery creates the entry, and a later one updates the same
   entry (BirchSeek sends an article again after a refresh). Keep `article.id` in a field of the
   entry. When a person deleted the entry, create it again.
5. An update keeps what a person set in the CMS: the status, the author, the category and the slug.
   It replaces the title, body, summary, image, SEO fields and structured data.
6. A repeated `X-BirchSeek-Delivery-Id` that was already handled answers `200` with the same result
   and writes nothing. Keep the last 100 IDs.
7. New entries are drafts by default. A setting can publish them at once.
8. Images: copy `featured_image` and each `<img>` in the body whose host is `api.birchseek.com` into
   the media library, with the alt text, and use the copy in the body. Fetch from that host only,
   over HTTPS, with no redirects, 10 MB at most, 10 seconds each, and only `image/webp`,
   `image/png`, `image/jpeg`, `image/gif` or `image/avif`. Name the file by its `sha256`, so an
   update does not copy it again. When a copy fails, keep the BirchSeek URL.
9. HTML: `article.html` is trusted only after the signature check. Pass it through the CMS's own
   filter when it has one. Keep the YouTube embed (`https://www.youtube-nocookie.com/embed/...`).
10. Structured data: print `article.schema` in one `<script type="application/ld+json">` in the
    page head, with `<` written as `\u003c`. Print it only on the public page of that entry.
11. SEO title, description, canonical and social image go into the CMS's own SEO fields when it has
    them. When it has none, the receiver prints the tags itself, unless another extension does.
12. `article.markdown` starts with `# <title>`, and `article.html` with `<h1><title></h1>`. The CMS
    prints the title too, so remove this opening h1 before any other step when it repeats
    `article.title`. Compare the text trimmed, with no regard to case, and with HTML entities
    decoded. A different h1 stays.

## Response

`200` with JSON:

```json
{ "ok": true, "id": "42", "status": "draft", "url": "https://example.com/blog/my-article" }
```

`status` is `draft` or `published`. `url` is the public address of the entry, also for a draft when
the CMS knows it. BirchSeek stores `url` as the live address when `status` is `published`, and then
starts the index checks.

## Settings screen

- The endpoint URL, ready to copy.
- A password field for the signing secret. Never print a saved secret.
- The defaults: status, author, category or section, and content type where the CMS has several.
- The last delivery: time, article, result.
- Three steps: add a Webhook connector in BirchSeek with the endpoint URL, paste the secret here,
  click **Send a test** in BirchSeek.

## Checks

`node tools/deliver.mjs --url <endpoint> --secret <secret> --suite` runs the rules above that can be
seen from outside. Each receiver must pass it on a real install of its CMS.
