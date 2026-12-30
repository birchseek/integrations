import { linkResolver, type LinkResolver } from "./links.ts";
import { readPages, type Page } from "./pages.ts";

export { matches } from "../glob.ts";
export { writeLlmsTxt, type LlmsTxtOptions } from "./llms-txt.ts";
export { redirects } from "./links.ts";
export { findPages } from "./pages.ts";
export { checkSite, reportSite, type CheckSiteOptions, type SiteReport } from "./report.ts";

/** Where a site generator put a site. */
export interface Build {
  /** The folder of the built files. */
  folder: string;
  /** The path of each page as a visitor sees it, without the base: `/blog/my-post/`. */
  paths: string[];
  /** The path of the site on its host. The default is `/`. */
  base?: string;
  /** The address of the site, for example `https://example.com`. */
  url?: string;
  /** Tells if a server or the host answers a path that has no file. */
  answers?: (path: string) => boolean;
}

export interface Site {
  folder: string;
  base: string;
  url: string | undefined;
  pages: Page[];
  exists: LinkResolver;
}

/** Reads the HTML of a built site. */
export async function readSite({ folder, paths, base = "/", url, answers }: Build): Promise<Site> {
  const [pages, exists] = await Promise.all([
    readPages(folder, paths),
    linkResolver(folder, base, answers),
  ]);
  return { folder, base, url, pages, exists };
}
