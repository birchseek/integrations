/** @param {string} text */
export const oneLine = (text) => text.trim().split(/\s+/).join(" ");

/** @param {string} text @param {number} length */
export const shorten = (text, length) =>
  text.length > length ? `${text.slice(0, length).trimEnd()}...` : text;

/** `1 image`, `2,187 images`. @param {number} n @param {string} one @param {string} [many] */
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/** `A, B and C`. @param {string[]} items */
export const listed = (items) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

// Scripts that put no spaces between words.
const UNSPACED = /[\u0e00-\u0eff\u1780-\u17ff\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;

/** @param {string} text */
export function countWords(text) {
  if (!UNSPACED.test(text)) return text.split(/\s+/).filter(Boolean).length;
  const segments = new Intl.Segmenter(undefined, { granularity: "word" }).segment(text);
  return Array.from(segments).filter((s) => s.isWordLike).length;
}

/** Characters, wide ones (Chinese, Japanese, Korean, emoji) counted twice. @param {string} text */
export const displayWidth = (text) =>
  Array.from(text).reduce(
    (sum, char) => sum + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u.test(char) ? 2 : 1),
    0,
  );
