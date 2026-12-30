import { check, RULES, type Finding, type RuleId, type Severity } from "../check.ts";
import { matches } from "../glob.ts";
import type { Site } from "./index.ts";

export interface CheckSiteOptions {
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

const ORDER: Severity[] = ["error", "warning", "notice"];
/** A finding on this many pages comes from the layout, so it is shown once. */
const SHARED = 3;
const PATHS_SHOWN = 3;

export interface SiteReport {
  /** `Checked 4 pages: 3 errors, 2 warnings, 0 notices.` */
  summary: string;
  /** What to fix on each page, a finding on each line. Empty when there is nothing to fix. */
  details: string;
  /** Why the build fails, when `failOn` says so. */
  failure?: string;
}

/** Checks each page of a site and logs what to fix. Throws when `failOn` says so. */
export function checkSite(
  site: Pick<Site, "pages" | "url" | "exists">,
  options: CheckSiteOptions,
  log: (text: string) => void,
): void {
  const { summary, details, failure } = reportSite(site, options);
  log(details ? `${summary}\n${details}\n` : summary);
  if (failure) throw new Error(failure);
}

/** Checks each page of a site. Throws when an option has a wrong word. */
export function reportSite(
  site: Pick<Site, "pages" | "url" | "exists">,
  options: CheckSiteOptions,
): SiteReport {
  validate(options);
  const results = checkPages(site, options);
  if (results.length === 0) return { summary: "There are no pages to check.", details: "" };
  const checked = `Checked ${plural(results.length, "page")}`;
  const { lines, counts } = summarize(results);
  if (lines.length === 0) return { summary: `${checked}. Nothing to fix.`, details: "" };

  const total = ORDER.map((severity) => plural(counts[severity], severity)).join(", ");
  const { failOn } = options;
  const fails = failOn && ORDER.slice(0, ORDER.indexOf(failOn) + 1).some((severity) => counts[severity]);
  return {
    summary: `${checked}: ${total}.`,
    details: lines.join("\n"),
    failure: fails ? `The SEO checks found ${total}. \`failOn\` is "${failOn}".` : undefined,
  };
}

/** Most configuration files are JavaScript, and a wrong word there would turn a check off. */
function validate({ failOn, rules = {} }: CheckSiteOptions): void {
  if (failOn !== undefined && !ORDER.includes(failOn)) {
    throw new Error(`\`failOn\` is "${failOn}". Use ${ORDER.join(", ")}.`);
  }
  for (const [rule, severity] of Object.entries(rules)) {
    if (!(rule in RULES)) {
      throw new Error(`There is no rule "${rule}". The rules are ${Object.keys(RULES).join(", ")}.`);
    }
    if (severity !== "off" && !ORDER.includes(severity)) {
      throw new Error(`The rule "${rule}" is "${severity}". Use ${ORDER.join(", ")} or off.`);
    }
  }
}

export function checkPages(
  { pages, url, exists }: Pick<Site, "pages" | "url" | "exists">,
  { rules, exclude, articles, ignoreLinks }: CheckSiteOptions,
): PageFindings[] {
  return pages
    .filter((page) => !page.hidden && !matches(page.path, exclude))
    .map(({ path, document }) => {
      const isArticle = articles ? matches(path, articles) : document.isArticle;
      const findings = check(document, {
        rules: isArticle ? rules : { ...rules, "figure-source": "off" },
        site: url,
        exists: (href) => matches(href, ignoreLinks) || exists(href, path),
      });
      return { path, findings };
    });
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
