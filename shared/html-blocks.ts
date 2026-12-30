import type { AnyNode, Element } from "domhandler";
import { parseDocument } from "htmlparser2";

/**
 * The body of an article as a list of blocks, for editors that do not store HTML. Each package turns
 * them into the nodes of its CMS.
 */
export type HtmlBlock =
  | { kind: "paragraph" | "quote"; spans: Span[] }
  | { kind: "heading"; level: number; spans: Span[] }
  | ListBlock
  | { kind: "table"; rows: Cell[][] }
  | { kind: "image"; src: string; alt: string }
  | { kind: "video"; url: string; title: string }
  | { kind: "code"; text: string }
  | { kind: "rule" };

export interface ListBlock {
  kind: "list";
  ordered: boolean;
  items: { spans: Span[]; lists: ListBlock[] }[];
}

export interface Cell {
  header: boolean;
  spans: Span[];
}

export type Mark = "bold" | "italic" | "underline" | "strikethrough" | "code";

/** A text with the same marks and link. `\n` is a line break. */
export interface Span {
  text: string;
  marks: Mark[];
  href?: string;
}

const MARKS: Record<string, Mark> = {
  strong: "bold",
  b: "bold",
  em: "italic",
  i: "italic",
  u: "underline",
  s: "strikethrough",
  del: "strikethrough",
  code: "code",
};
const INLINE = new Set([...Object.keys(MARKS), "a", "br", "span", "sub", "sup"]);
const YOUTUBE = /^https:\/\/www\.youtube-nocookie\.com\/embed\/([\w-]+)/;

export function readBlocks(html: string): HtmlBlock[] {
  const blocks: HtmlBlock[] = [];
  let line: Span[] = [];
  const flush = () => {
    const spans = tidy(line);
    if (spans.length > 0) blocks.push({ kind: "paragraph", spans });
    line = [];
  };
  const add = (block: HtmlBlock) => {
    flush();
    blocks.push(block);
  };

  const visit = (node: AnyNode) => {
    if (node.type === "text") return void line.push(...inline(node, []));
    if (!("children" in node) || node.type === "script" || node.type === "style") return;
    if (!isElement(node)) return node.children.forEach(visit);
    const { name, attribs } = node;
    const level = /^h([1-6])$/.exec(name)?.[1];
    if (level) add({ kind: "heading", level: Number(level), spans: spansOf(node) });
    else if (name === "img") add({ kind: "image", src: attribs.src ?? "", alt: attribs.alt ?? "" });
    else if (name === "ul" || name === "ol") add(readList(node));
    else if (name === "blockquote") {
      const parts = node.children.filter(isElement);
      const lines = (parts.length > 0 ? parts : [node]).map(spansOf);
      add({ kind: "quote", spans: lines.flatMap((spans, i) => (i > 0 ? [plain("\n"), ...spans] : spans)) });
    } else if (name === "pre") add({ kind: "code", text: textOf(node).replace(/\n$/, "") });
    else if (name === "table") add({ kind: "table", rows: readRows(node) });
    else if (name === "hr") add({ kind: "rule" });
    else if (name === "iframe") {
      const id = YOUTUBE.exec(attribs.src ?? "")?.[1];
      if (!id) return;
      const url = `https://www.youtube.com/watch?v=${id}`;
      add({ kind: "video", url, title: attribs.title || url });
    } else if (INLINE.has(name)) line.push(...inline(node, []));
    else {
      flush();
      node.children.forEach(visit);
      flush();
    }
  };
  parseDocument(html).children.forEach(visit);
  flush();
  return blocks;
}

const isElement = (node: AnyNode): node is Element => node.type === "tag";
const plain = (text: string): Span => ({ text, marks: [] });
const textOf = (node: AnyNode): string =>
  node.type === "text" ? node.data : "children" in node ? node.children.map(textOf).join("") : "";

function inline(node: AnyNode, marks: Mark[], href?: string): Span[] {
  const span = (text: string): Span[] => [{ text, marks, ...(href && { href }) }];
  if (node.type === "text") return span(node.data.replace(/\s+/g, " "));
  if (!isElement(node)) return [];
  if (node.name === "br") return span("\n");
  if (node.name === "img") return node.attribs.alt ? span(node.attribs.alt) : [];
  const mark = MARKS[node.name];
  const inner = mark && !marks.includes(mark) ? [...marks, mark] : marks;
  const target = node.name === "a" && node.attribs.href ? node.attribs.href : href;
  return node.children.flatMap((child) => inline(child, inner, target));
}

const spansOf = (node: Element): Span[] => tidy(node.children.flatMap((child) => inline(child, [])));

/** Joins equal neighbors, and removes the spaces at both ends of each line. */
function tidy(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const span of spans) {
    const last = out.at(-1);
    let { text } = span;
    if (!last || /[ \n]$/.test(last.text)) text = text.replace(/^ +/, "");
    if (!text) continue;
    if (last && text.startsWith("\n")) last.text = last.text.replace(/ +$/, "");
    if (last && last.href === span.href && last.marks.join() === span.marks.join()) last.text += text;
    else out.push({ ...span, text });
  }
  const last = out.at(-1);
  if (last) last.text = last.text.trimEnd();
  return out.filter(({ text }) => text !== "");
}

function readList(node: Element): ListBlock {
  const isList = (child: AnyNode): child is Element =>
    isElement(child) && (child.name === "ul" || child.name === "ol");
  const items = node.children.filter(isElement).flatMap((item) => {
    if (item.name !== "li") return [];
    const parts = item.children.flatMap((child) =>
      isElement(child) && child.name === "p" ? child.children : [child],
    );
    const own = parts.filter((part) => !isList(part)).flatMap((part) => inline(part, []));
    return [{ spans: tidy(own), lists: parts.filter(isList).map(readList) }];
  });
  return { kind: "list", ordered: node.name === "ol", items };
}

function readRows(node: Element): Cell[][] {
  return node.children.filter(isElement).flatMap((child) => {
    if (child.name !== "tr") return readRows(child);
    const cells = child.children.filter(isElement).filter(({ name }) => name === "td" || name === "th");
    return [cells.map((cell) => ({ header: cell.name === "th", spans: spansOf(cell) }))];
  });
}
