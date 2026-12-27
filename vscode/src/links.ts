import { existsSync, readdirSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";

const POST = [".md", ".mdx", ".markdown"];
/** A site generator makes these, so the source folder does not have them. */
const PAGE = /^\.(?:html?|php|aspx?)$/i;

/** `null` for a link that does not name a file next to the post, such as `/blog/` or `https:`. */
function filePath(folder: string, href: string): string | null {
  if (/^(?:[a-z][a-z\d+.-]*:|\/|#|\?)/i.test(href) || /[{}]/.test(href)) return null;
  const path = href.split(/[?#]/)[0]!;
  try {
    return join(folder, decodeURIComponent(path));
  } catch {
    return join(folder, path);
  }
}

/**
 * Tells if a relative link leads to a file or folder. `undefined`: it can be an address of the
 * built site, which the source folder does not show.
 */
export function fileExists(folder: string, href: string): boolean | undefined {
  const path = filePath(folder, href);
  if (path === null) return undefined;
  if (existsSync(path)) return true;
  const extension = extname(path);
  // `./v1.2` ends in a number, which is no file type.
  if (!/^\.[a-z][a-z\d]*$/i.test(extension) || PAGE.test(extension)) return undefined;
  return false;
}

/**
 * The link to the one file that a broken link can mean: the same name with other letter case or the
 * other Markdown extension.
 */
export function closestFile(folder: string, href: string): string | null {
  const path = filePath(folder, href);
  if (path === null || !existsSync(dirname(path))) return null;
  const key = (name: string) => {
    const extension = extname(name).toLowerCase();
    return basename(name, extname(name)).toLowerCase() + (POST.includes(extension) ? ".md" : extension);
  };
  const wanted = key(basename(path));
  const [name, another] = readdirSync(dirname(path)).filter((file) => key(file) === wanted);
  if (!name || another) return null;
  const [address = "", rest = ""] = /^([^?#]*)(.*)$/s.exec(href)?.slice(1) ?? [];
  return address.slice(0, address.lastIndexOf("/") + 1) + encodeURI(name) + rest;
}
