import type { Document } from "./document.ts";

export interface KeywordPlace {
  place: "title" | "description" | "address" | "opening" | "heading";
  found: boolean;
}

/** Scripts that put no space between words. */
const NO_SPACES = /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Thai}/u;

/**
 * Tells which of the places that show the subject of an article have the keyword. `slug` is the end of
 * its address. Without it, the address is left out.
 */
export function findKeyword(document: Document, keyword: string, slug?: string | null): KeywordPlace[] {
  const wanted = words(keyword);
  // `desk` is found in `desks` but not in `helpdesk`.
  const has = (text: string | null | undefined) =>
    words(text ?? "").includes(NO_SPACES.test(keyword) ? wanted.trimStart() : wanted);
  return [
    { place: "title", found: has(document.title) },
    { place: "description", found: has(document.description) },
    ...(slug ? [{ place: "address" as const, found: has(slug) }] : []),
    { place: "opening", found: has(document.blocks[0]?.text) },
    { place: "heading", found: document.headings.some(({ text, level }) => level > 1 && has(text)) },
  ];
}

const words = (text: string) =>
  ` ${text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()}`;
