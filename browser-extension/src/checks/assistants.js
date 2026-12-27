/** @import { Facts, Finding, PageDocument } from "../types.js" */
import { listed } from "../words.js";

/** Below this many words the page says too little to compare. */
const COMPARABLE_WORDS = 60;

/** Whether AI assistants can read the page. @param {Facts} facts @returns {Finding[]} */
export const assistants = (facts) => [
  ...crawlersKeptOut(facts),
  ...textFromScripts(facts),
  ...tagsFromScripts(facts),
  ...llmsFile(facts),
];

/** @param {Facts} facts @returns {Finding[]} */
function crawlersKeptOut({ crawlers }) {
  const blocked = crawlers.filter(({ crawler, blockedBy }) => crawler.assistant && blockedBy);
  if (blocked.length === 0) return [];
  const names = [...new Set(blocked.map(({ crawler }) => crawler.assistant ?? ""))];
  return [
    {
      id: "assistants_allowed",
      level: "problem",
      text: `robots.txt keeps out ${listed(names)}, so ${names.length === 1 ? "it" : "they"} cannot name or link to this page: allow ${blocked.length === 1 ? "this crawler" : "these crawlers"}.`,
      code: blocked.map(({ crawler }) => `User-agent: ${crawler.token}\nAllow: /`).join("\n\n"),
    },
  ];
}

/** @param {Facts} facts @returns {Finding[]} */
function textFromScripts({ page, sent }) {
  if (sent.kind !== "read" || page.words < COMPARABLE_WORDS) return [];
  const part = sent.document.words / page.words;
  if (part >= 0.7) return [];
  const found =
    sent.document.words < 20
      ? "Without scripts the page is empty"
      : `Only ${Math.round(part * 100)}% of the text is there without scripts`;
  return [
    {
      id: "plain_text",
      level: "problem",
      text: `${found}, and most AI crawlers do not run scripts: render the page on the server, or build it as static HTML.`,
      items: sent.missingTexts,
    },
  ];
}

/** @type {Array<{ name: string, has: (page: PageDocument) => boolean }>} */
const TAGS = [
  { name: "the title", has: (page) => page.titles.length > 0 },
  { name: "the description", has: (page) => page.descriptions.length > 0 },
  { name: "the canonical link", has: (page) => page.canonicals.length > 0 },
  { name: "the main heading", has: (page) => page.headings.some((h) => h.level === 1) },
  { name: "the picture for shared links", has: (page) => Boolean(page.tags["og:image"]) },
  { name: "the structured data", has: (page) => page.jsonLd.length > 0 },
];

/** @param {Facts} facts @returns {Finding[]} */
function tagsFromScripts({ page, sent }) {
  if (sent.kind !== "read") return [];
  const late = TAGS.filter((tag) => tag.has(page) && !tag.has(sent.document)).map((tag) => tag.name);
  if (late.length === 0) return [];
  const one = late.length === 1;
  return [
    {
      id: "late_tags",
      level: "advice",
      text: `A script adds ${listed(late)}, so AI crawlers and link previews miss ${one ? "it" : "them"}: put ${one ? "it" : "them"} in the HTML that the server sends.`,
    },
  ];
}

/** @param {Facts} facts @returns {Finding[]} */
const llmsFile = ({ hasLlms }) =>
  hasLlms === false
    ? [
        {
          id: "llms_txt",
          level: "advice",
          text: "The site has no llms.txt file, a short list of your best pages that some AI tools read: it is new and optional, so add it last.",
        },
      ]
    : [];
