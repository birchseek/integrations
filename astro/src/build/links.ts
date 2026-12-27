import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { AstroConfig, IntegrationResolvedRoute } from "astro";

/** Tells if an address on a page of the site goes somewhere. */
export type LinkResolver = (href: string, page: string) => boolean;

export async function linkResolver(
  folder: string,
  { base, build }: Pick<AstroConfig, "base" | "build">,
  routes: IntegrationResolvedRoute[],
): Promise<LinkResolver> {
  const root = base.replace(/\/$/, "");
  // A server or the host answers these, so the folder has no file for them.
  const answered = [
    ...routes.filter((r) => !r.isPrerendered || r.type === "redirect").map((r) => r.patternRegex),
    ...(await hostRedirects(folder)),
  ];

  return (href, page) => {
    const current = build.format === "file" ? page.replace(/(.)\/$/, "$1") : page;
    let path: string;
    try {
      path = decodeURIComponent(new URL(href, `http://site${root}${current}`).pathname);
    } catch {
      return false;
    }
    if (root) {
      // Another site can live next to this one on the same host.
      if (path !== root && !path.startsWith(`${root}/`)) return true;
      path = path.slice(root.length) || "/";
    }
    const trimmed = path.replace(/(.)\/$/, "$1");
    const file = join(folder, path);
    return (
      isFile(file) ||
      isFile(join(file, "index.html")) ||
      isFile(`${file.replace(/\/$/, "")}.html`) ||
      answered.some((pattern) => pattern.test(path) || pattern.test(trimmed))
    );
  };
}

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

/** The rules of a `_redirects` file, which Netlify and Cloudflare read. */
async function hostRedirects(folder: string): Promise<RegExp[]> {
  const text = await readFile(join(folder, "_redirects"), "utf8").catch(() => "");
  return text
    .split("\n")
    .map((line) => line.trim().split(/\s+/)[0]!)
    .filter((from) => from.startsWith("/") && from !== "/*")
    .map((from) => {
      const pattern = from
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\/\*$/, "(?:/.*)?")
        .replace(/\*/g, ".*")
        .replace(/\/:\w+/g, "/[^/]+");
      return new RegExp(`^${pattern}$`);
    });
}
