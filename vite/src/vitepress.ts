import type { Build } from "@birchseek/checks/site";
import type { ResolvedConfig } from "vite";

/** The part of the VitePress configuration that the plugin uses. */
interface VitePress {
  outDir: string;
  /** The source files of the pages: `guide/index.md`. */
  pages: string[];
  rewrites: { map: Record<string, string | undefined> };
  cleanUrls: boolean;
  site: { base: string };
  buildEnd?: (site: VitePress) => unknown;
}

export const vitePress = (config: ResolvedConfig) =>
  (config as ResolvedConfig & { vitepress?: VitePress }).vitepress;

/** VitePress runs Vite two times with one configuration. */
const seen = new WeakSet<VitePress>();

/** VitePress writes the pages after the builds of Vite, so the check waits for its own hook. */
export function afterPages(site: VitePress, check: (build: Build) => Promise<void>): void {
  if (seen.has(site)) return;
  seen.add(site);
  const { buildEnd } = site;
  site.buildEnd = async () => {
    await buildEnd?.(site);
    const { outDir, pages, rewrites, cleanUrls } = site;
    const paths = pages.map((page) => {
      const path = `/${rewrites.map[page] ?? page}`;
      return path.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, cleanUrls ? "" : ".html");
    });
    await check({ folder: outDir, paths, base: site.site.base });
  };
}
