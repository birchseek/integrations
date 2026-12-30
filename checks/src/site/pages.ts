import { readdir, readFile } from "node:fs/promises";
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

/** A file with none of these is no page, for example the file that proves who owns a site. */
const PAGE = /<(?:!doctype\s+html|html|head|title|meta|body)\b/i;

/** Pages that a host shows in place of a missing one. */
const FALLBACK = /^\/(?:200|404|500)(?:\.html|\/)?$/;

/**
 * The path of each HTML file in a folder: `/about/` for `about/index.html`, and `/about.html` for
 * `about.html`. With `cleanUrls`, the site shows `about.html` as `/about`.
 */
export async function findPages(folder: string, { cleanUrls = false } = {}): Promise<string[]> {
  const paths: string[] = [];
  const read = async (path: string): Promise<void> => {
    const entries = await readdir(join(folder, path), { withFileTypes: true });
    const folders = entries.filter(
      (entry) => entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules",
    );
    for (const { name } of entries.filter((entry) => entry.isFile() && entry.name.endsWith(".html"))) {
      if (name === "index.html") paths.push(path);
      else paths.push(path + (cleanUrls ? name.slice(0, -".html".length) : name));
    }
    await Promise.all(folders.map(({ name }) => read(`${path}${name}/`)));
  };
  await read("/");
  return paths.sort();
}

/**
 * Reads the HTML of each built page. Redirects, HTML files that are no pages and paths with no HTML
 * file are left out.
 */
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
      if (html === null || !PAGE.test(html) || REDIRECT.test(html.slice(0, 2000))) continue;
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
