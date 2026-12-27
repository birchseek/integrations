/** @import { Facts, Finding } from "./types.js" */
import { count, oneLine, shorten } from "./words.js";

const ITEMS_SHOWN = 10;

/** The findings as Markdown. @param {Facts} facts @param {Finding[]} findings @param {Date} date */
export function toMarkdown(facts, findings, date) {
  const { page, fits, url } = facts;
  const blocked = facts.crawlers.filter((c) => c.blockedBy).map((c) => c.crawler.token);
  const types = [...new Set(page.jsonLd.flatMap((block) => block.types))];
  const external = page.links.filter((link) => !link.internal).length;
  /** @param {"problem" | "advice"} level */
  const list = (level) => findings.filter((finding) => finding.level === level).map(findingText);
  return `${[
    `# SEO check of ${url.href}`,
    `BirchSeek SEO Check, ${date.toISOString().slice(0, 10)}`,
    ...section("To correct", list("problem")),
    ...section("To consider", list("advice")),
    "## Page",
    [
      `- Title: ${page.titles[0] ? `${text(page.titles[0])} (${fits.title.width} px)` : "none"}`,
      `- Description: ${page.descriptions[0] ? `${text(page.descriptions[0])} (${fits.description.width} px)` : "none"}`,
      `- Canonical: ${page.canonicals[0] ?? "none"}`,
      `- Words: ${page.words.toLocaleString("en")}`,
      `- Headings: ${page.headings.length}`,
      `- Images: ${page.images.length}`,
      `- Links: ${count(page.links.length - external, "internal", "internal")}, ${count(external, "external", "external")}`,
      `- Structured data: ${types.map(text).join(", ") || "none"}`,
      `- AI crawlers that robots.txt keeps out: ${facts.robots.kind === "unread" ? "not read" : blocked.join(", ") || "none"}`,
    ].join("\n"),
  ].join("\n\n")}\n`;
}

/** @param {string} heading @param {string[]} findings */
const section = (heading, findings) => (findings.length > 0 ? [`## ${heading}`, findings.join("\n")] : []);

/** @param {Finding} finding */
function findingText({ text: sentence, items = [], code }) {
  const more = items.length - ITEMS_SHOWN;
  return [
    `- ${text(sentence)}`,
    ...items.slice(0, ITEMS_SHOWN).map((item) => `  - ${text(shorten(item, 200))}`),
    ...(more > 0 ? [`  - and ${more} more`] : []),
    ...(code ? ["", ...fenced(code), ""] : []),
  ].join("\n");
}

/** The fence is longer than any run of backticks in the code. @param {string} code */
function fenced(code) {
  const longest = Math.max(2, ...Array.from(code.matchAll(/`+/g), (run) => run[0].length));
  const fence = "`".repeat(longest + 1);
  return [fence, ...code.split("\n"), fence].map((line) => `  ${line}`);
}

/** Text of the page is text, also when it holds Markdown or HTML. @param {string} value */
const text = (value) => oneLine(value).replace(/[\\`*_[\]<>]/g, "\\$&");
