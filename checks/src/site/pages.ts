import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { parseHtml } from "../html.ts";

export interface Page {
  /** The path without the base, with a slash at the start: `/blog/my-post/`. */
  path: string;
  document: ReturnType<typeof parseHtml>;
  /** A page that search engines may not show. */
  hidden: boolean;
}

const REDIRECT = /<meta\s[^>]*http-equiv=["']?refresh/i;
const NOINDEX = /<meta\s(?=[^>]*name=["']?(?:robots|googlebot)\b)[^>]*content=["'][^"']*\b(?:noindex|none)\b/i;

/** Pages that a host shows in place of a missing one. */
const FALLBACK = /^\/(?:200|404|500)(?:\.html|\/)?$/;

/** Reads the HTML of each built page. Redirects and paths with no HTML file are left out. */
export async function readPages(folder: string, paths: string[]): Promise<Page[]> {
  const pages: Page[] = [];
  const queue = paths.values();
  const read = async () => {
    for (const path of queue) {
      const html = await readFirst(
        path.endsWith(".html")
          ? [join(folder, path)]
          : [join(folder, path, "index.html"), join(folder, `${path.replace(/\/$/, "")}.html`)],
      );
      if (html === null || REDIRECT.test(html.slice(0, 2000))) continue;
      const hidden = NOINDEX.test(html) || FALLBACK.test(path);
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
