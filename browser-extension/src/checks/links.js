/** @import { Facts, Finding, Link, LinkAnswer } from "../types.js" */
import { count } from "../words.js";

/** @param {Facts} facts @returns {Finding[]} */
export function links({ page }) {
  /** @type {Finding[]} */
  const found = [];
  if (!page.links.some((link) => link.internal)) {
    found.push({
      id: "internal_links",
      level: "advice",
      text: "The page links to no page of your site, so readers and crawlers stop here: link to the pages that come next.",
    });
  }
  const nofollow = unique(page.links.filter((link) => link.internal && link.nofollow));
  if (nofollow.length > 0) {
    found.push({
      id: "internal_nofollow",
      level: "advice",
      text: `${count(nofollow.length, "link")} to your own site ${nofollow.length === 1 ? "is" : "are"} marked nofollow, which tells Google not to trust ${nofollow.length === 1 ? "it" : "them"}: remove the mark.`,
      items: nofollow,
    });
  }
  const unnamed = unique(page.links.filter((link) => link.text === "" && !link.hidden));
  if (unnamed.length > 0) {
    found.push({
      id: "link_text",
      level: "advice",
      text: `${count(unnamed.length, "link has", "links have")} no text, so nobody can tell where ${unnamed.length === 1 ? "it goes" : "they go"}: add a text, an alt text or an aria-label.`,
      items: unnamed,
    });
  }
  return found;
}

/** @param {Link[]} list */
const unique = (list) => [...new Set(list.map((link) => link.url))];

/**
 * The addresses that the page itself may ask: same origin only, because other
 * sites do not tell a page how they answer. Cloudflare turns each email address
 * into a link under /cdn-cgi/ that works only with its own script.
 *
 * @param {Link[]} list
 * @param {URL} url
 */
export const checkableLinks = (list, url) =>
  unique(list).filter((link) => {
    const { origin, pathname } = new URL(link);
    return origin === url.origin && !pathname.startsWith("/cdn-cgi/");
  });

/** An address that refuses this check can still work for a visitor. */
const REFUSED = [401, 403, 405, 429];

/** @param {LinkAnswer[]} answers @returns {Finding[]} */
export function brokenLinks(answers) {
  const broken = answers.flatMap(({ url, status }) =>
    status !== null && status >= 400 && !REFUSED.includes(status) ? [`${status} ${url}`] : [],
  );
  if (broken.length === 0) return [];
  return [
    {
      id: "broken_links",
      level: "problem",
      text: `${count(broken.length, "link leads", "links lead")} to an error, and a visitor who meets one leaves: correct ${broken.length === 1 ? "it" : "them"}, or redirect the address to the closest page.`,
      items: broken,
    },
  ];
}
