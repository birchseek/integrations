import assert from "node:assert/strict";
import { test } from "node:test";

import { check, position, type CheckOptions } from "../src/index.ts";
import { parseMarkdown, type MarkdownOptions } from "../src/markdown.ts";

const GOOD = `---
title: How to choose a desk
description: Measure the room first. Then compare the depth, the height and the noise of the motor.
---

`;
const at = (source: string, span?: { start: number; end: number }) =>
  span && source.slice(span.start, span.end);

function run(source: string, markdown: MarkdownOptions = {}, options: CheckOptions = {}) {
  return check(parseMarkdown(source, markdown), options).map((f) => [f.rule, at(source, f.at)]);
}

test("a good article has no findings", () => {
  const source = `${GOOD}Text with ![a desk](desk.png).

## Size

38% of desks are [under 100 cm wide](https://example.org/study).

### Depth

See [Size](#size).
`;
  assert.deepEqual(run(source), []);
});

test("the frontmatter", () => {
  assert.deepEqual(run("Text."), [
    ["title-missing", undefined],
    ["description-missing", undefined],
    ["h1-missing", undefined],
  ]);
  const title = "How to choose a standing desk for a small room in a shared flat with three people";
  const source = `---\ntitle: "${title}"\nseo:\n  description: Short.\n---\nText.\n`;
  assert.deepEqual(run(source), [
    ["title-width", `"${title}"`],
    ["description-short", "Short."],
  ]);
  const toml = `+++\ntitle = "Desks"\n[params]\ndescription = 'Short.'\n+++\nText.\n`;
  const document = parseMarkdown(toml, { descriptionFields: ["params.description"] });
  assert.equal(document.title, "Desks");
  assert.equal(at(toml, document.descriptionAt), "'Short.'");
  assert.equal(parseMarkdown("---\ntitle: [broken\n---\n\nText\n").headings.length, 0);
});

test("the suffix counts toward the width", () => {
  const source = GOOD.replace("a desk", "a standing desk for a small room in a flat");
  assert.deepEqual(run(source), []);
  assert.equal(run(source, {}, { titleSuffix: " | Northfield Desk" })[0]?.[0], "title-width");
});

test("headings", () => {
  assert.deepEqual(run(`${GOOD}# One\n\n# Two\n\n### Three\n\n##\n`), [
    ["h1-multiple", "# Two"],
    ["heading-order", "### Three"],
    ["heading-empty", "##"],
  ]);
  assert.deepEqual(run(`${GOOD}# One\n`, { titleIsHeading: true }), [["h1-multiple", "# One"]]);
  assert.deepEqual(run(`${GOOD}Text\n`, { titleIsHeading: false }), [["h1-missing", undefined]]);
  // A comment in a shell block is not a heading.
  assert.deepEqual(run(`${GOOD}\`\`\`sh\n# install\n\`\`\`\n\n### Deep\n`), [
    ["heading-order", "### Deep"],
  ]);
});

test("a heading gives the title when the frontmatter has none", () => {
  assert.equal(parseMarkdown("# Oak *desks*\n").title, "Oak desks");
});

test("images", () => {
  const source = `${GOOD}![](line.png)\n\n<img src="a.png">\n\n<img src="b.png" alt="">\n`;
  assert.deepEqual(run(source), [
    ["image-alt", "![](line.png)"],
    ["image-alt", '<img src="a.png">'],
  ]);
  const files = "![a](./gone.png) ![b](https://other.com/b.png) ![c](here.png) ![d](data:image/png;base64,AA)";
  assert.deepEqual(run(GOOD + files, {}, { exists: (src) => src === "here.png" }), [
    ["link-broken", "![a](./gone.png)"],
  ]);
});

test("links", () => {
  const source = `${GOOD}[a](/a) [b](/b#x) [c](https://www.acme.com/c) [d](https://other.com/d) [e](#no) [f][f]

[f]: ./f.md
`;
  const seen: string[] = [];
  const findings = run(source, {}, {
    site: "https://acme.com",
    exists: (href) => (seen.push(href), href !== "/b"),
  });
  assert.deepEqual(seen, ["/a", "/b", "https://www.acme.com/c", "./f.md"]);
  assert.deepEqual(findings, [
    ["link-broken", "[b](/b#x)"],
    ["link-broken", "[e](#no)"],
  ]);
});

test("anchors", () => {
  const source = `${GOOD}## Größe & Fuß

## Same

## Same

## Named {#own}

<a id="html"></a>

[1](#größe--fuß) [2](#gr%C3%B6%C3%9Fe--fu%C3%9F) [3](#same-1) [4](#own) [5](#html) [6](#top) [7](#named)
`;
  assert.deepEqual(run(source), [["link-broken", "[7](#named)"]]);
});

test("figures with no source", () => {
  const source = `${GOOD}The market grew 40% in 2025. Everyone should care. It *costs \`x\` $9* a month.

> A quote says that 3 out of 4 teams
> replaced it, or 1,200 of them.

A survey found that 12 teams agree. A report by Acme names 7 of them. Share a report with 5 people. Set the timeout to 30% of the total.

- It grew 12% last year.[^1]
- It grew 13% last year ([source](https://example.org)).
- It grew 14% last year ([more](/blog/more)).

Node 20 came out in 2023 with 5 changes.

    curl 40% of the text here

[^1]: A study of 40% of all desks.
`;
  assert.deepEqual(run(source), [
    ["figure-source", "The market grew 40% in 2025."],
    ["figure-source", "It *costs `x` $9* a month."],
    ["figure-source", "A quote says that 3 out of 4 teams\n> replaced it, or 1,200 of them."],
    ["figure-source", "A survey found that 12 teams agree."],
    ["figure-source", "A report by Acme names 7 of them."],
    ["figure-source", "It grew 14% last year ([more](/blog/more))."],
  ]);
});

test("rules can change", () => {
  const document = parseMarkdown(`${GOOD}It grew 40% in one year.\n\n# A\n\n# B\n`);
  const findings = check(document, { rules: { "figure-source": "off", "h1-multiple": "notice" } });
  assert.deepEqual(findings.map((f) => f.severity), ["notice"]);
});

test("MDX", () => {
  const source = `${GOOD}import Card from "./Card.astro";
import { Image } from "astro:assets";

export const rows = [{ share: "40% of all desks" }];

# Title {/* # not 40% of a heading */}

<Image src={photo} alt={\`A "desk"\`} />
<Image src={photo} />
<img {...props} />
<img src={"/a.png"} />

<Card title="x" data={{ a: 1 }}>

    It grew 40% in {year}, they say.

</Card>

[x](#from-card) <a href={"/gone"}>gone</a> <a href={url}>x</a>

\`\`\`js
import x from "y"; // {
\`\`\`

### Deep
`;
  const findings = run(source, { mdx: true }, { exists: () => false });
  assert.deepEqual(findings, [
    ["heading-order", "### Deep"],
    ["image-alt", "<Image src={photo} />"],
    ["image-alt", '<img src={"/a.png"} />'],
    ["link-broken", '<img src={"/a.png"} />'],
    ["link-broken", '<a href={"/gone"}>'],
    ["figure-source", "It grew 40% in {year}, they say."],
  ]);
});

test("Windows line ends", () => {
  const source = `${GOOD}Text.\n\n### Deep\n`.replace(/\n/g, "\r\n");
  const [finding] = check(parseMarkdown(source));
  assert.equal(finding?.rule, "heading-order");
  assert.deepEqual(position(source, finding!.at!.start), { line: 8, column: 1 });
});

test("a bare address is a link", () => {
  const { links } = parseMarkdown("Desks (https://example.org/a), www.example.org and\n*https://example.org/b*.\n");
  assert.deepEqual(
    links.map(({ href }) => href),
    ["https://example.org/a", "http://www.example.org", "https://example.org/b"],
  );
});
