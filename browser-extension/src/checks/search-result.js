/** @import { Facts, Finding } from "../types.js" */
import { SURFACES } from "../fit.js";
import { displayWidth } from "../words.js";

/** The title and the description. @param {Facts} facts @returns {Finding[]} */
export const searchResult = (facts) => [...title(facts), ...description(facts)];

/** @param {Facts} facts @returns {Finding[]} */
function title({ page, fits }) {
  const [first, ...more] = page.titles;
  if (!first) {
    return [
      {
        id: "title",
        level: "problem",
        text: "The page has no title, so Google writes its own: say what the page offers and for whom, then your brand.",
        code: "<title>What the page offers, for whom | Your brand</title>",
      },
    ];
  }
  /** @type {Finding[]} */
  const found = [];
  if (more.length > 0) {
    found.push({
      id: "title_repeated",
      level: "problem",
      text: `The page has ${more.length + 1} title tags, so it is not clear which one counts: keep one.`,
      items: page.titles,
    });
  }
  if (displayWidth(first) < 15) {
    found.push({
      id: "title_length",
      level: "advice",
      text: `The title is only "${first}", so it does not say what the page offers: add that, up to ${SURFACES.title.width} pixels.`,
    });
  } else if (fits.title.cut || fits.phoneTitle.cut) {
    const where = !fits.phoneTitle.cut ? "on a computer" : !fits.title.cut ? "on a phone" : "in its results";
    found.push({
      id: "title_length",
      level: "advice",
      text: `The title is ${fits.title.width} pixels wide and Google cuts it ${where}: put the words that make people click first, and shorten the rest to fit ${SURFACES.title.width} pixels.`,
    });
  }
  return found;
}

/** @param {Facts} facts @returns {Finding[]} */
function description({ page, fits }) {
  const [first, ...more] = page.descriptions;
  if (!first) {
    return [
      {
        id: "description",
        level: "problem",
        text: "The page has no description, so Google picks a sentence from it, which can be a menu or a cookie notice: write one or two sentences on what the page offers.",
        code: '<meta name="description" content="What the page offers, for whom, and the reason to open it.">',
      },
    ];
  }
  /** @type {Finding[]} */
  const found = [];
  if (more.length > 0) {
    found.push({
      id: "description_repeated",
      level: "problem",
      text: `The page has ${more.length + 1} descriptions, so it is not clear which one counts: keep one.`,
      items: page.descriptions,
    });
  }
  if (displayWidth(first) < 50) {
    found.push({
      id: "description_length",
      level: "advice",
      text: `The description is only ${displayWidth(first)} characters, so it gives little reason to click: write 50 to 160.`,
    });
  } else if (fits.description.cut) {
    found.push({
      id: "description_length",
      level: "advice",
      text: `The description is ${fits.description.width} pixels wide and Google cuts it at about ${SURFACES.description.width}: keep the reason to click in the first ${SURFACES.phoneDescription.width} pixels, because phones show less.`,
    });
  }
  return found;
}
