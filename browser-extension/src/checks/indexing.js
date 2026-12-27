/** @import { Facts, Finding } from "../types.js" */

/** Whether Google may read the page and show it. @param {Facts} facts @returns {Finding[]} */
export const indexing = (facts) => [
  ...answer(facts),
  ...robotsFile(facts),
  ...robotsRules(facts),
  ...canonical(facts),
  ...encryption(facts),
];

/** Answers that also mean "no robots here", so they prove nothing. */
const UNCLEAR = [401, 403, 405, 406, 429, 503];

/** @param {Facts} facts @returns {Finding[]} */
function answer({ sent }) {
  if (sent.kind !== "error" || UNCLEAR.includes(sent.status)) return [];
  return [
    {
      id: "status",
      level: "problem",
      text: `The server answers with error ${sent.status}, so Google does not show the page: bring it back, or send its address to the closest page with a 301 redirect.`,
    },
  ];
}

/** @param {Facts} facts @returns {Finding[]} */
function robotsFile({ robots, googleBlockedBy }) {
  if (robots.kind === "error") {
    return [
      {
        id: "google_allowed",
        level: "problem",
        text: `robots.txt answers with error ${robots.status}, and then Google stops reading the whole site: make it answer with the file, or with 404 when you have none.`,
      },
    ];
  }
  if (!googleBlockedBy) return [];
  return [
    {
      id: "google_allowed",
      level: "problem",
      text: `robots.txt keeps Google off this page (line ${googleBlockedBy.line}), so Google cannot read it: remove the rule, or limit it to the folders that must stay private.`,
      code: `Disallow: ${googleBlockedBy.path}`,
    },
  ];
}

/** @param {Facts} facts @returns {Finding[]} */
function robotsRules({ page, sent, robotsHeader }) {
  const written = [
    ...page.robots.map((content) => ({ content, code: `<meta name="robots" content="${content}">` })),
    { content: headerForGoogle(robotsHeader), code: `X-Robots-Tag: ${robotsHeader}` },
  ];
  const noindex = written.find(({ content }) => has(content, "noindex", "none"));
  if (noindex) {
    return [
      {
        id: "indexable",
        level: "problem",
        text: "The page asks Google not to show it: remove the noindex rule, unless the page must stay out of search results.",
        code: noindex.code,
      },
    ];
  }
  const early = sent.kind === "read" && sent.document.robots.find((content) => has(content, "noindex", "none"));
  if (early) {
    return [
      {
        id: "indexable",
        level: "problem",
        text: "The HTML that the server sends has a noindex rule that a script removes, and Google can stop at the rule: take it out of the HTML.",
        code: `<meta name="robots" content="${early}">`,
      },
    ];
  }
  /** @type {Finding[]} */
  const found = [];
  const nofollow = written.find(({ content }) => has(content, "nofollow"));
  if (nofollow) {
    found.push({
      id: "nofollow_page",
      level: "advice",
      text: "The page asks Google not to follow any of its links, also those to your own pages: remove the nofollow rule.",
      code: nofollow.code,
    });
  }
  const nosnippet = written.find(({ content }) => has(content, "nosnippet", "max-snippet:0"));
  if (nosnippet) {
    found.push({
      id: "nosnippet",
      level: "advice",
      text: "The page forbids Google to show text from it, which also keeps it out of AI Overviews: remove the rule, unless you want that.",
      code: nosnippet.code,
    });
  }
  return found;
}

/** @param {string} content @param {string[]} rules */
const has = (content, ...rules) =>
  content
    .toLowerCase()
    .replace(/:\s+/g, ":")
    .split(/[\s,;]+/)
    .some((rule) => rules.includes(rule));

const RULES_WITH_VALUE = ["max-snippet", "max-image-preview", "max-video-preview", "unavailable_after"];

/**
 * `otherbot: noindex, nofollow` is not for Google, `googlebot: noindex` is.
 *
 * @param {string} header
 */
export function headerForGoogle(header) {
  let agent = "";
  return header
    .split(",")
    .map((part) => {
      const [, name, rest] = /^\s*([\w-]+)\s*:(.*)$/.exec(part) ?? [];
      if (!name || RULES_WITH_VALUE.includes(name.toLowerCase())) return { agent, rule: part };
      agent = name.toLowerCase();
      return { agent, rule: rest };
    })
    .filter((part) => part.agent === "" || part.agent === "googlebot")
    .map((part) => part.rule.trim())
    .join(", ");
}

/** @param {Facts} facts @returns {Finding[]} */
function canonical({ url, page }) {
  const [first, ...more] = [...new Set(page.canonicals)];
  const own = `<link rel="canonical" href="${url.origin}${url.pathname}">`;
  if (!first) {
    return [
      {
        id: "canonical",
        level: "problem",
        text: "The page has no canonical link, so Google has to guess which of its addresses counts: add this line to the head.",
        code: own,
      },
    ];
  }
  if (more.length > 0) {
    return [
      {
        id: "canonical",
        level: "problem",
        text: `The page has ${more.length + 1} different canonical links, and Google then ignores all of them: keep one.`,
        items: [first, ...more],
      },
    ];
  }
  if (trimmed(first) === trimmed(url.href)) return [];
  return [
    {
      id: "canonical",
      level: "problem",
      text: "The canonical link names another page as the real one, so Google may drop this page: point it at this page, unless the other one has the same content.",
      items: [first],
      code: own,
    },
  ];
}

/** @param {string} url */
const trimmed = (url) => url.split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase();

/** @param {Facts} facts @returns {Finding[]} */
const encryption = ({ url }) =>
  url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    ? [
        {
          id: "https",
          level: "problem",
          text: 'The page does not use HTTPS, so browsers mark it "Not secure": turn on the certificate at your host, then redirect http to https.',
        },
      ]
    : [];
