import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { parseHtml } from "@birchseek/checks/html";

export interface Page {
  /** The path without the base, with a slash at the start: `/blog/my-post/`. */
  path: string;
  document: ReturnType<typeof parseHtml>;
  /** A page that search engines may not show. */
  hidden: boolean;
}

const REDIRECT = /<meta\s[^>]*http-equiv=["']?refresh/i;
const NOINDEX = /<meta\s(?=[^>]*name=["']?(?:robots|googlebot)\b)[^>]*content=["'][^"']*\b(?:noindex|none)\b/i;

/** Reads the HTML of each built page. Redirects are left out. */
export async function readPages(folder: string, built: { pathname: string }[]): Promise<Page[]> {
  const pages: Page[] = [];
  const queue = built.values();
  const read = async () => {
    for (const { pathname } of queue) {
      const path = `/${pathname.replace(/^\//, "")}`;
      const html = await readFirst([
        join(folder, path, "index.html"),
        join(folder, `${path.replace(/\/$/, "")}.html`),
      ]);
      if (html === null || REDIRECT.test(html.slice(0, 2000))) continue;
      const hidden = NOINDEX.test(html) || /^\/(?:404|500)\/?$/.test(path);
      pages.push({ path, document: parseHtml(html), hidden });
    }
  };
  await Promise.all(Array.from({ length: 16 }, read));
  return pages.sort((a, b) => (a.path < b.path ? -1 : 1));
}

async function readFirst(files: string[]): Promise<string | null> {
  for (const file of files) {
    try {
      return await readFile(file, "utf8");
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      if (code !== "ENOENT" && code !== "ENOTDIR") throw error;
    }
  }
  return null;
}
