import { KERNING, UNITS_PER_EM, WIDTHS } from "./font.ts";

/** The width of a text in pixels. */
export type Measure = (text: string) => number;

export interface Surface {
  /** Font size, px. */
  size: number;
  /** Width of one line, px. */
  width: number;
  lines: number;
}

/**
 * Where Google cuts a title or a description. Google publishes no limits, so these are working
 * figures. The snippet is cut by its total width, not by its lines.
 */
export const SURFACES = {
  desktopTitle: { size: 20, width: 600, lines: 1 },
  phoneTitle: { size: 20, width: 358, lines: 2 },
  desktopDescription: { size: 14, width: 990, lines: 1 },
  phoneDescription: { size: 14, width: 680, lines: 1 },
} satisfies Record<string, Surface>;

const widths = new Map<string, number>();
for (const [width, chars] of Object.entries(WIDTHS)) {
  for (const char of chars) widths.set(char, Number(width));
}
const kerning = new Map<string, number>();
for (const [adjust, pairs] of Object.entries(KERNING)) {
  for (let i = 0; i < pairs.length; i += 2) kerning.set(pairs.slice(i, i + 2), Number(adjust));
}

const ZERO_WIDTH = /\p{M}|\p{Cf}|\p{Emoji_Modifier}/u;
const FULL_WIDTH =
  /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|\p{Extended_Pictographic}|[\u3000-\u303f\uff00-\uff60]/u;
/** An average letter, for a script that the font table does not have. */
const UNKNOWN = 1139;

/** Measures a text in the font of Google's results at `size` pixels. */
export function measureAt(size: number): Measure {
  return (text) => {
    let units = 0;
    let before = "";
    for (const char of text.normalize("NFC")) {
      const known = widths.get(char);
      if (known !== undefined) units += known;
      else if (ZERO_WIDTH.test(char)) continue;
      else units += FULL_WIDTH.test(char) ? UNITS_PER_EM : UNKNOWN;
      units += kerning.get(before + char) ?? 0;
      before = char;
    }
    return (units * size) / UNITS_PER_EM;
  };
}

export interface Fit {
  /** What the reader sees, with the dots when it is cut. */
  shown: string;
  /** What is lost. Empty when all of it fits. */
  lost: string;
}

const DOTS = " ...";

/** Greedy line breaks at spaces, as a browser sets the text. */
function lineCount(words: string[], measure: Measure, width: number): number {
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

/** Cuts a text where the surface cuts it: at a word, with room for the dots. */
export function fit(
  text: string,
  surface: Surface,
  measure: Measure = measureAt(surface.size),
): Fit {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const { width, lines } = surface;
  if (lineCount(words, measure, width) <= lines) return { shown: words.join(" "), lost: "" };
  for (let kept = words.length - 1; kept > 0; kept--) {
    const shown = words.slice(0, kept).join(" ") + DOTS;
    if (lineCount(shown.split(" "), measure, width) <= lines) {
      return { shown, lost: words.slice(kept).join(" ") };
    }
  }
  // One word wider than the line.
  const chars = Array.from(words.join(" "));
  let end = chars.length;
  while (end > 1 && measure(chars.slice(0, end).join("") + DOTS) > width * lines) end--;
  return { shown: chars.slice(0, end).join("") + DOTS, lost: chars.slice(end).join("") };
}
