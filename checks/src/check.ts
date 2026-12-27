import { UNKNOWN_SOURCE, type Block, type Document, type Span } from "./document.ts";
import { inSource, sentences, statesFigure } from "./figures.ts";
import { fit, measureAt, SURFACES, type Surface } from "./width.ts";

export type Severity = "error" | "warning" | "notice";

/** Each rule with its default severity. */
export const RULES = {
  "title-missing": "error",
  "title-width": "warning",
  "description-missing": "error",
  "description-width": "warning",
  "description-short": "notice",
  "h1-missing": "error",
  "h1-multiple": "error",
  "heading-empty": "warning",
  "heading-order": "warning",
  "image-alt": "error",
  "link-broken": "error",
  "figure-source": "warning",
} as const satisfies Record<string, Severity>;

export type RuleId = keyof typeof RULES;

export interface Finding {
  rule: RuleId;
  severity: Severity;
  message: string;
  /** The place in the source, when the document has one. */
  at?: Span;
  /** The part of the document that the finding is about. */
  target?: { kind: "heading" | "image" | "link" | "block"; index: number };
}

export interface CheckOptions {
  /** A severity for a rule, or `off`. */
  rules?: Partial<Record<RuleId, Severity | "off">>;
  /** Text that the site adds to each title, for example ` | Acme`. It counts toward the width. */
  titleSuffix?: string;
  /** The address of the site. A link to its host is an internal link. */
  site?: string;
  /**
   * Tells if an internal address exists. It gets the address of each internal link and image as it is
   * written, without the `#fragment`. Return `undefined` when you cannot tell. Without it, only `#fragment` links in the
   * same document are checked.
   */
  exists?: (href: string) => boolean | undefined;
}

/** A description narrower than this leaves more than half of the line on a phone empty, px. */
const SHORT_DESCRIPTION = 330;

/** Checks a document. The title comes first, then each kind of finding in the order of the page. */
export function check(document: Document, options: CheckOptions = {}): Finding[] {
  const findings: Finding[] = [];
  const report = (rule: RuleId, message: string, place: Pick<Finding, "at" | "target"> = {}) => {
    const severity = options.rules?.[rule] ?? RULES[rule];
    if (severity !== "off") findings.push({ rule, severity, message, ...place });
  };
  checkTitle(document, options.titleSuffix ?? "", report);
  checkDescription(document, report);
  checkHeadings(document, report);
  document.images.forEach((image, index) => {
    if (image.alt === null) {
      report("image-alt", `The image ${short(image.src)} has no alt text.`, {
        at: image.at,
        target: { kind: "image", index },
      });
    }
  });
  checkLinks(document, options, report);
  checkFigures(document, siteHost(options.site), report);
  return findings;
}

type Report = (rule: RuleId, message: string, place?: Pick<Finding, "at" | "target">) => void;

const px = (text: string, surface: Surface) => Math.round(measureAt(surface.size)(text));
const short = (text: string, max = 80) => {
  const line = text.replace(/\s+/g, " ").trim();
  return `"${line.length > max ? `${line.slice(0, max).trimEnd()}...` : line}"`;
};

function checkTitle(document: Document, suffix: string, report: Report) {
  const at = document.titleAt;
  const title = document.title?.trim();
  if (!title) return report("title-missing", "The page has no title.", { at });
  const full = title + suffix;
  const { lost } = fit(full, SURFACES.desktopTitle);
  if (lost) {
    const width = px(full, SURFACES.desktopTitle);
    report(
      "title-width",
      `The title is ${width} px wide and Google shows about ${SURFACES.desktopTitle.width}. It cuts ${short(lost)}.`,
      { at },
    );
  }
}

function checkDescription(document: Document, report: Report) {
  const at = document.descriptionAt;
  const description = document.description?.trim();
  if (!description) {
    return report("description-missing", "The page has no meta description.", { at });
  }
  const surface = SURFACES.desktopDescription;
  const { lost } = fit(description, surface);
  const width = px(description, surface);
  if (lost) {
    report(
      "description-width",
      `The description is ${width} px wide and Google shows about ${surface.width}. It cuts ${short(lost)}.`,
      { at },
    );
  } else if (width < SHORT_DESCRIPTION) {
    report(
      "description-short",
      `The description has ${description.length} characters. Google shows about 155.`,
      { at },
    );
  }
}

function checkHeadings({ headings, title, titleIsHeading }: Document, report: Report) {
  const main = headings.flatMap((heading, index) => (heading.level === 1 ? [index] : []));
  const allowed = titleIsHeading ? 0 : 1;
  // A title that is set outside the text is often the main heading of the page.
  if (main.length === 0 && (titleIsHeading === false || (titleIsHeading === undefined && !title))) {
    report("h1-missing", "The page has no main heading (h1).");
  }
  for (const index of main.slice(allowed)) {
    const message = titleIsHeading
      ? `${short(headings[index]!.text)} is a second main heading (h1). The page shows its title as the h1.`
      : `${short(headings[index]!.text)} is one of ${main.length} main headings (h1). Keep one.`;
    report("h1-multiple", message, { at: headings[index]!.at, target: { kind: "heading", index } });
  }
  let previous = titleIsHeading || main.length === 0 ? 1 : 0;
  headings.forEach(({ level, text, at }, index) => {
    const place = { at, target: { kind: "heading" as const, index } };
    if (!text.trim()) report("heading-empty", `A heading (h${level}) has no text.`, place);
    if (previous > 0 && level > previous + 1) {
      report(
        "heading-order",
        `${short(text)} is an h${level} after an h${previous}. Use an h${previous + 1}.`,
        place,
      );
    }
    previous = level;
  });
}

function siteHost(site: string | undefined): string | null {
  if (!site || !URL.canParse(site)) return null;
  return new URL(site).host.replace(/^www\./, "");
}

const SCHEME = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

function isInternal(href: string, host: string | null): boolean {
  if (!SCHEME.test(href)) return true;
  if (!host || !/^(?:https?:)?\/\//i.test(href)) return false;
  const url = href.startsWith("//") ? `https:${href}` : href;
  return URL.canParse(url) && new URL(url).host.replace(/^www\./, "") === host;
}

function checkLinks(document: Document, { site, exists }: CheckOptions, report: Report) {
  const host = siteHost(site);
  document.images.forEach(({ src, at }, index) => {
    if (!src || src === UNKNOWN_SOURCE || !isInternal(src, host) || exists?.(src) !== false) return;
    report("link-broken", `The image ${short(src)} does not exist.`, {
      at,
      target: { kind: "image", index },
    });
  });
  const anchors = document.anchors && new Set(document.anchors);
  document.links.forEach(({ href, at }, index) => {
    if (!isInternal(href, host)) return;
    const place = { at, target: { kind: "link" as const, index } };
    const hash = href.indexOf("#");
    const path = hash < 0 ? href : href.slice(0, hash);
    if (path) {
      if (exists?.(path) === false) {
        report("link-broken", `The link to ${short(href)} goes to a page that does not exist.`, place);
      }
    } else if (hash === 0 && anchors) {
      const id = decode(href.slice(1));
      // A browser scrolls to the start of the page for these two.
      if (id && id !== "top" && !anchors.has(id)) {
        report("link-broken", `The link to ${short(href)} has no target on this page.`, place);
      }
    }
  });
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

const cites = (block: Block, host: string | null) =>
  block.links.some((href) => href.startsWith("#") || !isInternal(href, host));

function checkFigures({ blocks }: Document, host: string | null, report: Report) {
  blocks.forEach((block, index) => {
    if (cites(block, host)) return;
    for (const { text, at } of sentences(block.text)) {
      if (!statesFigure(text)) continue;
      report("figure-source", `No source link for ${short(text, 120)}`, {
        at: inSource(block, at),
        target: { kind: "block", index },
      });
    }
  });
}
