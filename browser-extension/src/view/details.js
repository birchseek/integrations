/** @import { Facts, RobotsState, Sent } from "../types.js" */
import { count, listed, shorten } from "../words.js";
import { el, facts as rows, list, section } from "./element.js";

/** @param {Facts} facts */
export const addressView = ({ page, robotsHeader, sent, url }) =>
  section(
    "Address and index",
    "",
    rows([
      ["Address", url.href],
      ["Canonical", [...new Set(page.canonicals)].join(", ") || "None"],
      ["Robots tag", page.robots.join(", ") || "None"],
      ["X-Robots-Tag", robotsHeader || (sent.kind === "read" ? "None" : "Not read")],
      ["Language", page.lang || "None"],
      ["Words", page.words.toLocaleString("en")],
    ]),
  );

/** @param {Facts} facts */
export function headingsView({ page: { headings } }) {
  const rows = headings.map((heading) =>
    el("span", { class: `h${heading.level}` }, el("span", { class: "quiet" }, `H${heading.level}`), heading.text || "(empty)"),
  );
  return section("Headings", String(headings.length), rows.length > 0 ? list(rows, "outline") : "None");
}

/** @param {Facts} facts */
export const imagesView = ({ page: { images } }) =>
  section(
    "Images",
    String(images.length),
    images.length > 0
      ? list(
          images.map((image) =>
            el(
              "div",
              {},
              image.alt === null
                ? image.hidden ? "Hidden from screen readers" : "No alt text"
                : image.alt.trim() || 'Decoration (alt="")',
              el("span", { class: "quiet address" }, shorten(image.src, 200)),
            ),
          ),
        )
      : "None",
  );

/** @param {Facts} facts */
export function structuredDataView({ page: { jsonLd } }) {
  return section(
    "Structured data",
    String(jsonLd.length),
    jsonLd.length > 0
      ? list(
          jsonLd.map((block) =>
            block.error ? `Error: ${block.error}` : block.types.join(", ") || "Names no type",
          ),
        )
      : "None",
  );
}

/** @param {Facts} facts */
export const languagesView = ({ page: { alternates } }) =>
  section(
    "Languages",
    String(alternates.length),
    alternates.length > 0
      ? rows(alternates.map((alternate) => [alternate.lang || "(empty)", alternate.href]))
      : "The page has no hreflang links. It needs them only when it exists in more than one language.",
  );

const ROLES = /** @type {const} */ ([
  ["search", "Find pages for answers"],
  ["user", "Open a page when a person asks"],
  ["training", "Collect text to train models"],
]);

/** @type {Record<Exclude<RobotsState["kind"], "error">, string>} */
const ROBOTS = {
  present: "robots.txt lets a crawler in unless a rule keeps it out.",
  missing: "The site has no robots.txt, so every crawler may read it.",
  unread: "robots.txt was not read, so this is not known.",
};

/** @param {Facts} facts */
export function crawlersView({ crawlers, robots, hasLlms }) {
  const known = robots.kind === "present" || robots.kind === "missing";
  const kept = crawlers.filter((access) => access.blockedBy).length;
  return section(
    "AI crawlers",
    known ? (kept > 0 ? `${kept} of ${crawlers.length} kept out` : "All may read the page") : "Not known",
    el("p", {}, robots.kind === "error" ? `robots.txt answers with error ${robots.status}.` : ROBOTS[robots.kind]),
    ...(known
      ? ROLES.flatMap(([role, title]) => [
          el("h3", {}, title),
          rows(
            crawlers
              .filter(({ crawler }) => crawler.role === role)
              .map(({ crawler, blockedBy }) => [
                crawler.token,
                `${blockedBy ? `Kept out by line ${blockedBy.line}` : "May read"}, for ${crawler.product}${blockedBy && crawler.mayIgnore ? ". It may not follow robots.txt" : ""}`,
              ]),
          ),
        ])
      : []),
    rows([["llms.txt", hasLlms === null ? "Not read" : hasLlms ? "Present" : "None"]]),
  );
}

/** @param {Sent} sent */
const notCompared = (sent) => {
  if (sent.kind === "error") return `The site answers with error ${sent.status} to a request without cookies.`;
  if (sent.kind === "elsewhere") return `Without cookies this address leads to ${sent.url}`;
  return "The page did not let this check read its HTML.";
};

/** @param {Facts} facts */
export function scriptsView({ page, sent }) {
  if (sent.kind !== "read") return section("Text without scripts", "Not known", el("p", {}, notCompared(sent)));
  const { missingTexts, document: plain } = sent;
  const changed = [
    plain.titles[0] !== page.titles[0] && "the title",
    plain.descriptions[0] !== page.descriptions[0] && "the description",
    plain.canonicals[0] !== page.canonicals[0] && "the canonical link",
  ].filter((name) => name !== false);
  return section(
    "Text without scripts",
    `${plain.words.toLocaleString("en")} of ${count(page.words, "word")}`,
    changed.length > 0 && el("p", {}, `Scripts change ${listed(changed)}.`),
    missingTexts.length > 0
      ? el("div", {}, el("p", {}, "This text is on the page only after scripts run:"), list(missingTexts.map((text) => shorten(text, 200)), "places"))
      : el("p", {}, "All the text is in the HTML that the server sends."),
  );
}
