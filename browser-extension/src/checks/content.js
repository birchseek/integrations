/** @import { Facts, Finding, Heading } from "../types.js" */
import { count } from "../words.js";

/** Headings, images, language and phone setup. @param {Facts} facts @returns {Finding[]} */
export const content = (facts) => [
  ...mainHeading(facts.page.headings),
  ...headingOrder(facts.page.headings),
  ...imageText(facts),
  ...setup(facts),
];

/** @param {Heading[]} headings @returns {Finding[]} */
function mainHeading(headings) {
  const main = headings.filter((heading) => heading.level === 1);
  if (main.length === 1) return [];
  if (main.length === 0) {
    return [
      {
        id: "heading",
        level: "problem",
        text: "The page has no main heading, which tells people and search engines what it is about: make its largest line an H1.",
      },
    ];
  }
  return [
    {
      id: "heading",
      level: "advice",
      text: `The page has ${main.length} main headings, so it is not clear what it is about: keep one H1 and make the others H2.`,
      items: main.map((heading) => heading.text || "(empty)"),
    },
  ];
}

/** @param {Heading[]} headings @returns {Finding[]} */
function headingOrder(headings) {
  /** @type {Finding[]} */
  const found = [];
  const skips = headings.flatMap((heading, i) => {
    const before = headings[i - 1];
    return before && heading.level > before.level + 1
      ? [`H${heading.level} "${heading.text}" comes after H${before.level} "${before.text}"`]
      : [];
  });
  if (skips.length > 0) {
    found.push({
      id: "heading_order",
      level: "advice",
      text: `The headings skip a level in ${count(skips.length, "place")}, so the outline has gaps: use the next level down.`,
      items: skips,
    });
  }
  const empty = headings.filter((heading) => heading.text === "").length;
  if (empty > 0) {
    found.push({
      id: "heading_empty",
      level: "advice",
      text: `${count(empty, "heading has", "headings have")} no text, and screen readers still announce ${empty === 1 ? "it" : "them"}: give ${empty === 1 ? "it" : "each"} a text or remove the tag.`,
    });
  }
  return found;
}

/** @param {Facts} facts @returns {Finding[]} */
function imageText({ page }) {
  const missing = page.images.filter((image) => image.alt === null && !image.hidden);
  if (missing.length === 0) return [];
  return [
    {
      id: "image_text",
      level: "problem",
      text: `${missing.length} of ${count(page.images.length, "image")} ${missing.length === 1 ? "has" : "have"} no alt text, so blind visitors and Google Images do not know what ${missing.length === 1 ? "it shows" : "they show"}: describe each one, or use alt="" for decoration.`,
      items: missing.map((image) => image.src || "(no address)"),
    },
  ];
}

/** @param {Facts} facts @returns {Finding[]} */
function setup({ page }) {
  /** @type {Finding[]} */
  const found = [];
  if (!page.lang) {
    found.push({
      id: "language",
      level: "problem",
      text: "The page does not name its language, so browsers and screen readers guess: add it to the html tag.",
      code: '<html lang="en">',
    });
  }
  if (!page.viewport.replaceAll(" ", "").includes("width=device-width")) {
    found.push({
      id: "viewport",
      level: "problem",
      text: "The page is not set up for phones, which show it as a small copy of the desktop page: add this line to the head.",
      code: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    });
  }
  return found;
}
