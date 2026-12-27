import { check, type Finding, type RuleId, type Severity } from "@birchseek/checks";
import type { AstroIntegrationLogger } from "astro";

import { matches } from "./glob.ts";
import type { LinkResolver } from "./links.ts";
import type { Page } from "./pages.ts";

export interface CheckPagesOptions {
  /** A severity for a rule, or `off`. */
  rules?: Partial<Record<RuleId, Severity | "off">>;
  /** Fails the build when a finding has this severity or a higher one. */
  failOn?: Severity;
  /** Pages to leave out, as globs on the path: `/tags/**`. */
  exclude?: string[];
  /**
   * The pages where each figure needs a source, as globs on the path. The default is each page that
   * says it is an article, in `og:type` or in its structured data.
   */
  articles?: string[];
  /** Internal links that are correct although the build has no page for them, as globs. */
  ignoreLinks?: string[];
}

export interface PageFindings {
  path: string;
  findings: Finding[];
}

export function checkPages(
  pages: Page[],
  site: string | undefined,
  exists: LinkResolver,
  options: CheckPagesOptions,
): PageFindings[] {
  const { rules, exclude, articles, ignoreLinks } = options;
  return pages
    .filter((page) => !page.hidden && !matches(page.path, exclude))
    .map(({ path, document }) => {
      const isArticle = articles ? matches(path, articles) : document.isArticle;
      const findings = check(document, {
        rules: isArticle ? rules : { ...rules, "figure-source": "off" },
        site,
        exists: (href) => matches(href, ignoreLinks) || exists(href, path),
      });
      return { path, findings };
    });
}

const ORDER: Severity[] = ["error", "warning", "notice"];
/** A finding on this many pages comes from the layout, so it is shown once. */
const SHARED = 3;
const PATHS_SHOWN = 3;

export function report(
  results: PageFindings[],
  { failOn }: CheckPagesOptions,
  logger: Pick<AstroIntegrationLogger, "info">,
): void {
  const { lines, counts } = summarize(results);
  const total = ORDER.map((severity) => plural(counts[severity], severity)).join(", ");
  if (lines.length === 0) logger.info(`Checked ${plural(results.length, "page")}. Nothing to fix.`);
  else logger.info(`Checked ${plural(results.length, "page")}: ${total}.\n${lines.join("\n")}\n`);

  if (failOn && ORDER.slice(0, ORDER.indexOf(failOn) + 1).some((severity) => counts[severity])) {
    throw new Error(`The SEO checks found ${total}. \`failOn\` is "${failOn}".`);
  }
}

export function summarize(results: PageFindings[]) {
  const places = new Map<string, { finding: Finding; paths: string[] }>();
  for (const { path, findings } of results) {
    for (const finding of findings) {
      const key = `${finding.rule} ${finding.message}`;
      const place = places.get(key) ?? { finding, paths: [] };
      if (!place.paths.includes(path)) place.paths.push(path);
      places.set(key, place);
    }
  }
  const counts: Record<Severity, number> = { error: 0, warning: 0, notice: 0 };
  const shared: { finding: Finding; paths: string[] }[] = [];
  const byPage = new Map<string, Finding[]>();
  for (const place of places.values()) {
    if (place.paths.length >= SHARED) {
      shared.push(place);
      counts[place.finding.severity]++;
    } else {
      counts[place.finding.severity] += place.paths.length;
      for (const path of place.paths) {
        byPage.set(path, [...(byPage.get(path) ?? []), place.finding]);
      }
    }
  }
  const lines: string[] = [];
  const line = ({ severity, message, rule }: Finding) =>
    `    ${severity.padEnd(8)}${message}  (${rule})`;
  if (shared.length > 0) {
    lines.push("", "  On many pages");
    for (const { finding, paths } of sorted(shared, (place) => place.finding)) {
      const more = paths.length - PATHS_SHOWN;
      lines.push(line(finding));
      lines.push(
        `            ${paths.slice(0, PATHS_SHOWN).join(", ")}${more > 0 ? ` and ${more} more` : ""}`,
      );
    }
  }
  for (const [path, findings] of [...byPage].sort(([a], [b]) => (a < b ? -1 : 1))) {
    lines.push("", `  ${path}`, ...sorted(findings, (finding) => finding).map(line));
  }
  return { lines, counts };
}

const sorted = <T>(items: T[], finding: (item: T) => Finding) =>
  items.toSorted((a, b) => ORDER.indexOf(finding(a).severity) - ORDER.indexOf(finding(b).severity));

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
