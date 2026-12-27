import type { Block, Span } from "./document.ts";

/** A number that states a fact about the world. A plain year, a version or a step number does not. */
const FIGURE = new RegExp(
  [
    String.raw`\d[\d.,]*\s?(?:%|percent\b|per cent\b|percentage points?\b)`,
    String.raw`[$€£¥₹]\s?\d`,
    String.raw`\d[\d.,]*\s?(?:USD|EUR|GBP|dollars|euros|pounds)\b`,
    String.raw`\d[\d.,]*\s?(?:thousand|million|billion|trillion)\b`,
    String.raw`\b\d+(?:\.\d+)?x\s(?:more|less|faster|slower|higher|lower|as|the)\b`,
    String.raw`\b\d+(?:\.\d+)? times (?:more|less|faster|slower|higher|lower|as|the)\b`,
    String.raw`\b\d+ (?:out of|in) (?:every )?\d+\b`,
    String.raw`\b\d{1,3}(?:,\d{3})+\b`,
  ].join("|"),
  "i",
);
const EVIDENCE =
  /\b(?:according to|stud(?:y|ies)|surveys?|surveyed|reported|reports? (?:by|from|found|says?|shows?|that)|research(?:ers)?|benchmarks?)\b/i;

/** Verbs that open an instruction. A step of a how-to has no source to check it against. */
const INSTRUCTION = new Set(
  (
    "add call change check choose click configure copy create delete disable download enable enter " +
    "export go import install launch log make move navigate open paste pick point press put remove " +
    "rename replace restart run save select send set sign start stop switch test try turn type " +
    "update upload use visit wait"
  ).split(" "),
);
const STATEMENT = new Set(["of", "results", "is", "are", "was", "were"]);

function isInstruction(sentence: string): boolean {
  const [first = "", second = ""] = sentence.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  return INSTRUCTION.has(first) && !STATEMENT.has(second);
}

export function statesFigure(sentence: string): boolean {
  if (sentence.endsWith("?") || isInstruction(sentence)) return false;
  if (sentence.split(/\s+/).length < 4) return false;
  return FIGURE.test(sentence) || (/\d/.test(sentence) && EVIDENCE.test(sentence));
}

/** Splits at a full stop, a question mark or an exclamation mark before a space. */
export function sentences(text: string): { text: string; at: Span }[] {
  const out: { text: string; at: Span }[] = [];
  for (const match of text.matchAll(/\S[\s\S]*?(?:[.!?]+["'”’)\]]*(?=\s|$)|$)/g)) {
    const sentence = match[0].trimEnd();
    out.push({ text: sentence, at: { start: match.index, end: match.index + sentence.length } });
  }
  return out;
}

/** The place in the source of a range of a block's text. */
export function inSource(block: Block, range: Span): Span | undefined {
  if (!block.runs?.length) return block.at;
  const place = (offset: number) => {
    const run = block.runs!.findLast(([text]) => text <= offset) ?? block.runs![0]!;
    return run[1] + offset - run[0];
  };
  return { start: place(range.start), end: place(range.end - 1) + 1 };
}
