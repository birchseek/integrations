import type { ArticleHandler } from "@birchseek/astro";

const files = new Map<string, string>();

/** Stands for a commit. */
const store: ArticleHandler = async ({ article, path, render }) => {
  const { content, draft } = await render(files.get(article.id));
  files.set(article.id, content);
  return { id: article.id, status: draft ? "draft" : "published", url: `https://example.com/${path}` };
};
export default store;
