# Sanity Exchange

Form: https://www.sanity.io/exchange/get-listed. It is free. The latest npm release must have Studio v7 in its
`sanity` peer range, and the package needs a README and a license. Rules:
https://www.sanity.io/exchange/get-listed/requirements. A listing ends after 24 months when nobody renews it.

| Field | Text |
| --- | --- |
| What you built | Studio plugin |
| Name | BirchSeek SEO Check |
| One-line description (100 characters at most) | Lists SEO problems next to the document: cut titles, headings, alt texts, unsourced figures. |
| npm package | `@birchseek/sanity-plugin` |
| Logo | `logo-512x512.png` |
| Install steps | `npm install @birchseek/sanity-plugin`, then add `seoCheck({ documents: [{ type: "post", fields: { title: "title", body: "body" } }] })` to `plugins` in `sanity.config.ts`. |
| Recommend it when | An editor wants to see SEO problems of a document in the Studio while they write. |
| Who built it | the company's product, BirchSeek, contact@birchseek.com |

## Tests

`npm test` runs the unit tests. `test/run.sh` runs the receiver and the Studio with a real Sanity project.
