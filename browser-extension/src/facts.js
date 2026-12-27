/** @import { Answer, Capture, Facts, Measure, PageDocument, RobotsState, Sent } from "./types.js" */
import { CRAWLERS } from "./crawlers.js";
import { fit, SURFACES } from "./fit.js";
import { readDocument } from "./read-document.js";
import { parseRobots, rulesFor, verdict } from "./robots.js";

/**
 * What the checks need, from what the page gave back.
 *
 * @param {Capture} capture
 * @param {Measure} measure
 * @returns {Facts}
 */
export function factsOf(capture, measure) {
  const url = new URL(capture.url);
  const page = readDocument(capture.html, capture.url);
  const sent = sentPage(capture.sent, url, page);
  const rules = parseRobots(isFile(capture.robots) ? capture.robots.text : "");
  const path = url.pathname + url.search;
  /** @param {{ token: string, fallsBackTo?: string }} crawler */
  const blockedBy = (crawler) => {
    const { allowed, rule } = verdict(rulesFor(rules, crawler), path);
    return allowed ? null : rule;
  };
  const title = page.titles[0] ?? "";
  const description = page.descriptions[0] ?? "";
  return {
    url,
    page,
    sent,
    robotsHeader: sent.kind === "read" ? (capture.sent?.robotsTag ?? "") : "",
    robots: robotsState(capture.robots),
    googleBlockedBy: blockedBy({ token: "Googlebot" }),
    crawlers: CRAWLERS.map((crawler) => ({ crawler, blockedBy: blockedBy(crawler) })),
    hasLlms: capture.llms && isFile(capture.llms) && capture.llms.text.trim() !== "",
    fits: {
      title: fit(title, measure, SURFACES.title),
      phoneTitle: fit(title, measure, SURFACES.phoneTitle),
      description: fit(description, measure, SURFACES.description),
      phoneDescription: fit(description, measure, SURFACES.phoneDescription),
    },
  };
}

/** @param {Answer | null} answer @param {URL} url @param {PageDocument} page @returns {Sent} */
function sentPage(answer, url, page) {
  if (!answer) return { kind: "unread" };
  if (answer.status >= 400) return { kind: "error", status: answer.status };
  if (address(new URL(answer.url)) !== address(url)) return { kind: "elsewhere", url: answer.url };
  const document = readDocument(answer.text, url.href);
  const known = squeeze(document.texts.join(""));
  return {
    kind: "read",
    document,
    missingTexts: page.texts.filter((text) => text.split(" ").length >= 4 && !known.includes(squeeze(text))),
  };
}

/** @param {URL} url */
const address = (url) => url.origin + url.pathname.replace(/\/$/, "");

/** Text without spaces, because two versions of a page break it in other places. @param {string} text */
const squeeze = (text) => text.replace(/\s+/g, "").toLowerCase();

/**
 * A text file that is there. Many sites answer each unknown address with a web
 * page and status 200.
 *
 * @param {Answer | null} answer
 * @returns {answer is Answer}
 */
const isFile = (answer) =>
  answer !== null &&
  answer.status >= 200 &&
  answer.status < 300 &&
  !/^\s*(<!--[\s\S]*?-->\s*)*<(!doctype|html)/i.test(answer.text);

/** @param {Answer | null} answer @returns {RobotsState} */
function robotsState(answer) {
  if (!answer) return { kind: "unread" };
  if (answer.status >= 500) return { kind: "error", status: answer.status };
  return { kind: isFile(answer) ? "present" : "missing" };
}
