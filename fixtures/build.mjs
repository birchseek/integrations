// Writes article.json: a full `article.published` body. Run `node fixtures/build.mjs` after a change.

import { writeFileSync } from "node:fs";

const image = (file, sha256, alt, slot, anchor_heading) => ({
  slot,
  url: `https://api.birchseek.com/m/${file}.webp`,
  alt,
  mime: "image/webp",
  width: 1376,
  height: 768,
  sha256,
  anchor_heading,
});
const featured = image("0On0lq_bUrblDmLSrFFKllrDqKKrPHBg", "e1b82812f1204a2e8be4cc7cef4a39e8d6aaad36761cdfc461b13e9b6bbc11d6", "A person checks a claim against its source page", 0, null);
const inline = image("0O99SoWLnHsLxoVHg3udv0SzhDc4wsIP", "a000a69f4aa5f8882b78e6df6336c18acfd3b4551474a1ea417347aac2ea4cb9", "A draft on its way to a website", 1, "How to compare the options");

const title = "How to choose a reporting tool";
const description = "Compare reporting tools with the tasks you do each week, not with a feature list.";
const excerpt = "A team that picks a tool by its feature list often changes it within a year.";
const faq = [{ question: "How long does a trial need?", answer: "Two weeks shows most of the weekly tasks." }];
const video = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
const player = `<iframe src="${video}" title="A walkthrough" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
const schema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Article", "@id": "https://example.com/#article", headline: title, description, datePublished: "2026-12-27", author: { "@type": "Person", name: "Jane Editor" } },
    {
      "@type": "FAQPage",
      "@id": "https://example.com/#faq",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
    },
  ],
};

const markdown = `# ${title}

${excerpt} This sample article has each part that a real one can have.

## How to compare the options

Write down the three tasks you do each week. Then try each one in every tool, and note the time.

![${inline.alt}](${inline.url})

| Task | Tool A | Tool B |
| --- | --- | --- |
| Import a file | 2 minutes | 5 minutes |
| Share a report | 1 minute | 1 minute |

> Test with your own data. A demo data set hides the slow parts.

- Ask who owns the data.
- Ask how you export it.

## Watch a walkthrough

${player}

## Sources

1. The example domain is reserved for documentation - [IANA](https://www.iana.org/help/example-domains)
`;

const html = `<h1>${title}</h1>
<p>${excerpt} This sample article has each part that a real one can have.</p>
<h2>How to compare the options</h2>
<p>Write down the three tasks you do each week. Then try each one in every tool, and note the time.</p>
<p><img src="${inline.url}" alt="${inline.alt}" /></p>
<table><thead><tr><th>Task</th><th>Tool A</th><th>Tool B</th></tr></thead><tbody>
<tr><td>Import a file</td><td>2 minutes</td><td>5 minutes</td></tr>
<tr><td>Share a report</td><td>1 minute</td><td>1 minute</td></tr>
</tbody></table>
<blockquote>
<p>Test with your own data. A demo data set hides the slow parts.</p>
</blockquote>
<ul>
<li>Ask who owns the data.</li>
<li>Ask how you export it.</li>
</ul>
<h2>Watch a walkthrough</h2>
${player}
<h2>Sources</h2>
<ol>
<li>The example domain is reserved for documentation - <a href="https://www.iana.org/help/example-domains">IANA</a></li>
</ol>
`;

const article = {
  id: "0197f9c8-1a2b-7d4e-8f3c-5b6a7c8d9e0f",
  title,
  slug: "how-to-choose-a-reporting-tool",
  tags: ["reporting", "buying guides"],
  publish_date: "2026-12-27",
  published_at: "2026-12-27T09:30:00.000Z",
  excerpt,
  keyword: "how to choose a reporting tool",
  locale: "en-US",
  author: "Jane Editor",
  markdown,
  html,
  meta: { title: `${title}: a test you can do in a day`, description },
  frontmatter: { title, description, publish_date: "2026-12-27", tags: ["reporting", "buying guides"], faq, author: "Jane Editor", image: featured.url, image_alt: featured.alt, schema, schema_json: JSON.stringify(schema) },
  citations: [
    {
      claim_text: "The example domain is reserved for documentation",
      claim_type: "fact",
      source_url: "https://www.iana.org/help/example-domains",
      source_title: "IANA",
      source_quote: null,
      verification_status: "verified",
      verification_method: "substring",
    },
  ],
  faq,
  featured_image: featured,
  images: [inline],
  video: {
    video_id: "dQw4w9WgXcQ",
    title: "A walkthrough",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    embed_url: video,
    anchor_heading: "Watch a walkthrough",
  },
  schema,
};

const event = { event: "article.published", article, site: { id: "0197f9c8-0000-7000-8000-000000000001", url: "https://example.com" } };
writeFileSync(new URL("article.json", import.meta.url), `${JSON.stringify(event, null, 2)}\n`);
