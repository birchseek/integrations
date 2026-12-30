import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { readBlocks } from "./html-blocks.ts";

test("reads each part of the sample article", () => {
  const { article } = JSON.parse(readFileSync(new URL("../fixtures/article.json", import.meta.url), "utf8"));
  const blocks = readBlocks(article.html);
  assert.deepEqual(
    blocks.map(({ kind }) => kind),
    ["heading", "paragraph", "heading", "paragraph", "image", "table", "quote", "list", "heading", "video", "heading", "list"],
  );
  const table = blocks.find((block) => block.kind === "table");
  assert.deepEqual(table?.rows.map((row) => row.map(({ header }) => header)), [
    [true, true, true],
    [false, false, false],
    [false, false, false],
  ]);
  const video = blocks.find((block) => block.kind === "video");
  assert.equal(video?.url, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
});

test("keeps marks, links and line breaks", () => {
  assert.deepEqual(readBlocks("<p> Read <strong>the <em>new</em></strong> <a href='/a'><code>docs</code></a>. <br> End </p>"), [
    {
      kind: "paragraph",
      spans: [
        { text: "Read ", marks: [] },
        { text: "the ", marks: ["bold"] },
        { text: "new", marks: ["bold", "italic"] },
        { text: " ", marks: [] },
        { text: "docs", marks: ["code"], href: "/a" },
        { text: ".\nEnd", marks: [] },
      ],
    },
  ]);
});

test("reads a list in a list, and code with its line breaks", () => {
  assert.deepEqual(readBlocks("<ul><li><p>One</p><ol><li>Deep</li></ol></li></ul><pre><code>a\n  b\n</code></pre><hr>"), [
    {
      kind: "list",
      ordered: false,
      items: [
        {
          spans: [{ text: "One", marks: [] }],
          lists: [{ kind: "list", ordered: true, items: [{ spans: [{ text: "Deep", marks: [] }], lists: [] }] }],
        },
      ],
    },
    { kind: "code", text: "a\n  b" },
    { kind: "rule" },
  ]);
});

test("leaves out frames of other sites and scripts", () => {
  assert.deepEqual(readBlocks('<iframe src="https://example.com/"></iframe><script>alert(1)</script>'), []);
});
