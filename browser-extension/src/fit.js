/** @import { Fit, Measure } from "./types.js" */

/**
 * Where Google cuts a title or a description. Google publishes no limits, so
 * these are working figures: the result column is 600 px on a computer, a phone
 * shows the title on two lines, and the fonts are Arial at 20 and 14 px.
 */
const FAMILY = 'Arial, "Liberation Sans", Arimo, Helvetica, sans-serif';

export const SURFACES = {
  title: { font: `20px ${FAMILY}`, width: 600, lines: 1 },
  phoneTitle: { font: `20px ${FAMILY}`, width: 358, lines: 2 },
  // A description is cut by its total width, not by its lines.
  description: { font: `14px ${FAMILY}`, width: 990, lines: 1 },
  phoneDescription: { font: `14px ${FAMILY}`, width: 680, lines: 1 },
};

const DOTS = " ...";

/** The browser's own text engine. @returns {Measure} */
export function canvasMeasure() {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) throw new Error("This browser cannot measure text.");
  return (text, font) => {
    context.font = font;
    return context.measureText(text).width;
  };
}

/**
 * @param {string} text
 * @param {Measure} measure
 * @param {{ font: string, width: number, lines: number }} surface
 * @returns {Fit}
 */
export function fit(text, measure, { font, width, lines }) {
  const words = text.split(/\s+/).filter(Boolean);
  const whole = words.join(" ");
  const total = Math.round(measure(whole, font));
  /** @param {string} shown */
  const fits = (shown) => lineCount(shown.split(" "), (t) => measure(t, font), width) <= lines;
  if (fits(whole)) return { width: total, shown: whole, cut: false };
  for (let kept = words.length - 1; kept > 0; kept--) {
    const shown = words.slice(0, kept).join(" ") + DOTS;
    if (fits(shown)) return { width: total, shown, cut: true };
  }
  // One word wider than the line.
  const chars = Array.from(whole);
  let end = chars.length;
  while (end > 1 && measure(chars.slice(0, end).join("") + DOTS, font) > width * lines) end--;
  return { width: total, shown: chars.slice(0, end).join("") + DOTS, cut: true };
}

/**
 * Line breaks at spaces, as a browser sets the text.
 *
 * @param {string[]} words
 * @param {(text: string) => number} measure
 * @param {number} width
 */
function lineCount(words, measure, width) {
  let lines = 1;
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= width) {
      line = next;
      continue;
    }
    if (line) lines++;
    line = word;
    lines += Math.max(0, Math.ceil(measure(word) / width) - 1);
  }
  return lines;
}
