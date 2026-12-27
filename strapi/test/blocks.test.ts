import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { toBlocks, type Block, type Inline } from "../server/src/blocks.ts";

const run = (html: string) => toBlocks(html, (url) => (url.endsWith("a.webp") ? { id: 7, url } : undefined));
const text = (value: string, marks = {}) => ({ type: "text", text: value, ...marks });

test("text and marks", () => {
  assert.deepEqual(run('<p>A <strong>b <em>c</em></strong> <code>d</code>\n<a href="/x">e <b>f</b></a></p>'), [
    {
      type: "paragraph",
      children: [
        text("A "),
        text("b ", { bold: true }),
        text("c", { bold: true, italic: true }),
        text(" "),
        text("d", { code: true }),
        text(" "),
        { type: "link", url: "/x", children: [text("e "), text("f", { bold: true })] },
        text(""),
      ],
    },
  ]);
});

test("lists", () => {
  assert.deepEqual(run("<ol>\n<li><p>One</p>\n<ul><li>Two</li></ul></li></ol>"), [
    {
      type: "list",
      format: "ordered",
      indentLevel: 0,
      children: [
        { type: "list-item", children: [text("One")] },
        {
          type: "list",
          format: "unordered",
          indentLevel: 1,
          children: [{ type: "list-item", children: [text("Two")] }],
        },
      ],
    },
  ]);
});

test("images, code, tables, quotes and videos", () => {
  const blocks = run(
    '<p>Before <img src="https://x/a.webp" alt="A"> after</p><img src="https://x/b.webp" alt="B">' +
      '<pre><code class="x">a &lt; b\n  c\n</code></pre><table><tr><th>1</th><td><a href="/t">2</a></td></tr></table>' +
      "<blockquote><p>One</p><p>Two</p></blockquote>" +
      '<iframe src="https://www.youtube-nocookie.com/embed/abc" title="V"></iframe><iframe src="https://evil.example"></iframe>',
  );
  assert.deepEqual(blocks.map((b) => b.type), ["paragraph", "image", "paragraph", "paragraph", "code", "paragraph", "quote", "paragraph"]);
  assert.deepEqual(blocks[1], {
    type: "image",
    image: { id: 7, url: "https://x/a.webp", alternativeText: "A" },
    children: [text("")],
  });
  const words = (block: Block | undefined) => JSON.stringify(block);
  assert.ok(words(blocks[3]).includes("https://x/b.webp"));
  assert.deepEqual(blocks[4]!.children, [text("a < b\n  c")]);
  assert.ok(words(blocks[5]).includes('"1"') && words(blocks[5]).includes('" | "') && words(blocks[5]).includes("/t"));
  assert.ok(words(blocks[7]).includes("https://www.youtube.com/watch?v=abc"));
});

test("each line starts and ends with a text", () => {
  const { article } = JSON.parse(readFileSync(new URL("../../fixtures/article.json", import.meta.url), "utf8"));
  const lines = (blocks: Block[]): Inline[][] =>
    blocks.flatMap((b) => (b.type === "list" ? lines(b.children as never) : [b.children as Inline[]]));
  const all = lines(toBlocks(`${article.html}<p><a href="/a">a</a><a href="/b">b</a></p>`, () => undefined));
  assert.ok(all.length > 8);
  for (const line of all) {
    assert.equal(line[0]?.type, "text");
    assert.equal(line.at(-1)?.type, "text");
    line.forEach((node, i) => node.type === "link" && assert.equal(line[i - 1]?.type, "text"));
  }
  assert.deepEqual(run(""), [{ type: "paragraph", children: [text("")] }]);
});
