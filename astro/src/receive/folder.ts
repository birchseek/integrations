import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative } from "node:path";

import { ID_FIELD, readFrontmatter, type ArticleHandler } from "./post.ts";

/** Stores posts in the project folder, for `astro dev`. */
export function writeToFolder(root: string): ArticleHandler {
  return async ({ article, path, render }) => {
    const folder = join(root, dirname(path));
    const present = await findPost(folder, article.id);
    const file = present?.file ?? freePath(join(root, path), article.id);
    const { content, images, draft } = await render(present?.content);
    for (const image of images) {
      await mkdir(dirname(join(root, image.path)), { recursive: true });
      await writeFile(join(root, image.path), image.bytes);
    }
    await mkdir(folder, { recursive: true });
    await writeFile(file, content);
    return { id: relative(root, file), status: draft ? "draft" : "published" };
  };
}

async function findPost(folder: string, id: string) {
  if (!existsSync(folder)) return null;
  for (const name of await readdir(folder, { recursive: true })) {
    if (![".md", ".mdx"].includes(extname(name))) continue;
    const file = join(folder, name);
    const content = await readFile(file, "utf8");
    if (content.includes(id) && readFrontmatter(content)[ID_FIELD] === id) return { file, content };
  }
  return null;
}

/** Another post can have the same slug. */
function freePath(file: string, id: string): string {
  const extension = extname(file);
  return existsSync(file) ? `${file.slice(0, -extension.length)}-${id.slice(-8)}${extension}` : file;
}
