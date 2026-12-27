import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mock, test } from "node:test";

import type { ArticleEvent } from "@birchseek/receiver";

import { createPost, readFrontmatter, type PostOptions } from "../src/receive/post.ts";

const { article } = JSON.parse(
  readFileSync(new URL("../../fixtures/article.json", import.meta.url), "utf8"),
) as ArticleEvent;
const options: PostOptions = { folder: "src/content/blog", format: "md", publish: false, fields: {} };

test("a new post, then an update", async (t) => {
  t.after(() => mock.restoreAll());
  mock.method(globalThis, "fetch", async () =>
    new Response("abc", { headers: { "content-type": "image/webp" } }),
  );
  const fields = { date: "date", schema: false } as const;
  const first = await createPost(article, { ...options, fields }).render();
  assert.equal(first.draft, true);
  assert.equal(first.images.length, 2);
  assert.ok(first.content.includes(`](./images/${article.images![0]!.sha256}.webp)`));
  const frontmatter = readFrontmatter(first.content);
  assert.equal(frontmatter.birchseekId, article.id);
  assert.match(first.content, /^date: 2026-12-27T/m);
  assert.equal("schema" in frontmatter, false);

  const edited = first.content.replace("draft: true", "draft: false\ncategory: Tools").replace("Jane Editor", "Ann");
  const change = { ...article, title: "New: title", author: "Jane", updated_date: "2027-01-02" };
  const second = await createPost(change, { ...options, fields }).render(edited);
  assert.equal(second.draft, false);
  const after = readFrontmatter(second.content);
  assert.deepEqual([after.title, after.category, after.author], ["New: title", "Tools", "Ann"]);
  assert.match(second.content, /^updatedDate: 2027-01-02T/m);
});

test("a path stays in the folder", () => {
  const path = (slug: string) => createPost({ ...article, slug }, options).path;
  assert.equal(path("../../../etc/passwd"), "src/content/blog/etc-passwd.md");
  assert.equal(path(".."), `src/content/blog/${article.id}.md`);
  assert.equal(path("größe-1"), "src/content/blog/größe-1.md");
});

test("MDX", async () => {
  const markdown = "Use {x} and <5 or <https://a.b> `{y}`.\n\n```js\nif (a < b) { c }\n```\n\n<iframe src=\"a\"></iframe>\n";
  const plain = { ...article, markdown, featured_image: null, images: [], html: "" };
  const { content } = await createPost(plain, { ...options, format: "mdx", publish: true }).render();
  assert.equal(readFrontmatter(content).draft, undefined);
  assert.ok(
    content.endsWith(
      'Use \\{x\\} and \\<5 or [https://a.b](https://a.b) `{y}`.\n\n```js\nif (a < b) { c }\n```\n\n<iframe src="a"></iframe>\n',
    ),
    content,
  );
});
