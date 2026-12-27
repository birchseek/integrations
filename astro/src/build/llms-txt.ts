import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { AstroConfig, AstroIntegrationLogger } from "astro";

import { matches } from "./glob.ts";
import type { Page } from "./pages.ts";

export interface LlmsTxtOptions {
  /** The name of the site. The default is the h1 or the title of the home page. */
  title?: string;
  /** One or two sentences about the site. The default is the description of the home page. */
  description?: string;
  /** Pages to leave out, as globs on the path: `/tags/**`. */
  exclude?: string[];
}

/** Writes `llms.txt`, a list of the pages for language models (https://llmstxt.org). */
export async function writeLlmsTxt(
  folder: string,
  pages: Page[],
  { site, base }: Pick<AstroConfig, "site" | "base">,
  options: LlmsTxtOptions,
  logger: Pick<AstroIntegrationLogger, "info" | "warn">,
): Promise<void> {
  const file = join(folder, "llms.txt");
  if (existsSync(file)) return logger.info("The site has its own llms.txt, so none is written.");
  if (!site) return logger.warn("Set `site` in the Astro config to get an llms.txt file.");
  const root = new URL(base.endsWith("/") ? base : `${base}/`, site);
  const text = renderLlmsTxt(pages, root, options);
  if (!text) return;
  await writeFile(file, text);
  logger.info("Wrote llms.txt.");
}

export function renderLlmsTxt(pages: Page[], root: URL, options: LlmsTxtOptions): string | null {
  const home = pages.find((page) => page.path === "/");
  const listed = pages.filter(
    ({ path, hidden }) =>
      !hidden && path !== "/" && !matches(path, options.exclude),
  );
  if (!home && listed.length === 0) return null;

  const title = options.title ?? (home && name(home)) ?? root.host;
  const description = options.description ?? home?.document.description;
  const lines = [`# ${oneLine(title)}`];
  if (description?.trim()) lines.push("", `> ${oneLine(description)}`);

  const groups = new Map<string, Page[]>();
  for (const page of listed) {
    const segment = page.path.split("/")[1]!;
    groups.set(segment, [...(groups.get(segment) ?? []), page]);
  }
  const single: Page[] = [];
  const sections: [string, Page[]][] = [];
  for (const [segment, group] of groups) {
    if (group.length > 1) sections.push([segment, group]);
    else single.push(...group);
  }
  if (single.length > 0) sections.unshift(["pages", single]);
  for (const [segment, group] of sections) {
    const words = segment.replace(/[-_]+/g, " ");
    lines.push("", `## ${words[0]!.toUpperCase()}${words.slice(1)}`, "");
    for (const page of group) {
      const url = new URL(page.path.slice(1), root).href;
      const about = page.document.description?.trim();
      lines.push(`- [${label(name(page))}](${url})${about ? `: ${oneLine(about)}` : ""}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

function name({ path, document }: Page): string {
  const heading = document.headings.find(({ level, text }) => level === 1 && text);
  return heading?.text || document.title || path;
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const label = (text: string) => oneLine(text).replace(/[[\]]/g, "\\$&");
