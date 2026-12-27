/** A range of characters in the source text. */
export interface Span {
  start: number;
  end: number;
}

export interface Heading {
  level: number;
  text: string;
  at?: Span;
}

/** The `src` of an image whose address is an expression in the source. */
export const UNKNOWN_SOURCE = "{...}";

export interface Image {
  src: string;
  /** `null` when there is no alt attribute. An empty text marks a decorative image. */
  alt: string | null;
  at?: Span;
}

export interface Link {
  href: string;
  text: string;
  at?: Span;
}

/** A paragraph or a list item, without its code. */
export interface Block {
  text: string;
  /** The addresses that this block links to. A footnote mark is `#fn`. */
  links: string[];
  at?: Span;
  /**
   * Where pieces of `text` come from: pairs of an offset in `text` and the offset of the same
   * character in the source, in order.
   */
  runs?: [text: number, source: number][];
}

/**
 * What the checks read. `parseMarkdown` and `parseHtml` make one, and a program that has a page in
 * another form can build its own. Everything is in the order of the page.
 */
export interface Document {
  title: string | null;
  titleAt?: Span;
  description: string | null;
  descriptionAt?: Span;
  headings: Heading[];
  images: Image[];
  links: Link[];
  /** The prose of the article. */
  blocks: Block[];
  /** The ids that a `#fragment` link can point to. Leave it out when they are not known. */
  anchors?: string[];
  /**
   * The page shows `title` as its main heading, outside this text. Leave it out when that is not
   * known.
   */
  titleIsHeading?: boolean;
}

/** The line and the column of an offset, both from 1. */
export function position(source: string, offset: number): { line: number; column: number } {
  const before = source.slice(0, offset);
  return { line: before.split("\n").length, column: offset - before.lastIndexOf("\n") };
}
