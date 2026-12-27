import type { AnyNode, Element } from "domhandler";
import { parseDocument } from "htmlparser2";

/** The nodes of Strapi's Blocks field. */
export interface TextNode {
  type: "text";
  text: string;
  bold?: true;
  italic?: true;
  underline?: true;
  strikethrough?: true;
  code?: true;
}
export interface LinkNode {
  type: "link";
  url: string;
  children: TextNode[];
}
export type Inline = TextNode | LinkNode;
export interface ListNode {
  type: "list";
  format: "ordered" | "unordered";
  indentLevel?: number;
  children: ({ type: "list-item"; children: Inline[] } | ListNode)[];
}
export type Block =
  | { type: "paragraph" | "quote"; children: Inline[] }
  | { type: "heading"; level: number; children: Inline[] }
  | { type: "code"; children: TextNode[] }
  | { type: "image"; image: Record<string, unknown>; children: TextNode[] }
  | ListNode;

type Marks = Omit<TextNode, "type" | "text">;

const MARKS: Record<string, Marks> = {
  strong: { bold: true },
  b: { bold: true },
  em: { italic: true },
  i: { italic: true },
  u: { underline: true },
  s: { strikethrough: true },
  del: { strikethrough: true },
  code: { code: true },
};

const LINES = new Set(["p", "div", "section", "figure", "figcaption", "dt", "dd"]);

/** Converts HTML to Blocks. `imageOf` gives the media file of an address, and an image without one becomes a link. */
export function toBlocks(html: string, imageOf: (url: string) => Record<string, unknown> | undefined): Block[] {
  const blocks: Block[] = [];
  let line: Inline[] = [];
  const flush = () => {
    const children = tidy(line);
    if (children.some((node) => node.type === "link" || node.text.trim())) {
      blocks.push({ type: "paragraph", children });
    }
    line = [];
  };

  const visit = (node: AnyNode) => {
    if (node.type === "text") return void line.push(...inline(node, {}));
    if (!("children" in node) || node.type === "script" || node.type === "style") return;
    if (!isElement(node)) return node.children.forEach(visit);
    const level = /^h([1-6])$/.exec(node.name)?.[1];
    if (node.name === "img") {
      flush();
      blocks.push(imageBlock(node, imageOf));
    } else if (level) {
      flush();
      blocks.push({ type: "heading", level: Number(level), children: inlines(node) });
    } else if (node.name === "ul" || node.name === "ol") {
      flush();
      blocks.push(list(node, 0));
    } else if (node.name === "blockquote") {
      flush();
      const parts = node.children.filter(isElement);
      const children = (parts.length > 0 ? parts : [node]).flatMap((part, i) => [
        ...(i > 0 ? [text("\n")] : []),
        ...inlines(part),
      ]);
      blocks.push({ type: "quote", children: tidy(children) });
    } else if (node.name === "pre") {
      flush();
      blocks.push({ type: "code", children: [text(raw(node).replace(/\n$/, ""))] });
    } else if (node.name === "tr") {
      flush();
      // Blocks has no tables, so each row is a paragraph.
      const cells = node.children.filter((c): c is Element => isElement(c) && /^t[dh]$/.test(c.name));
      line = cells.flatMap((cell, i) => [...(i > 0 ? [text(" | ")] : []), ...inlines(cell)]);
      flush();
    } else if (node.name === "iframe") {
      flush();
      // Blocks has no embeds, so a video is a link.
      const id = /^https:\/\/www\.youtube-nocookie\.com\/embed\/([\w-]+)/.exec(node.attribs.src ?? "")?.[1];
      if (id) {
        const url = `https://www.youtube.com/watch?v=${id}`;
        line.push(link(url, [text(node.attribs.title || url)]));
        flush();
      }
    } else if (node.name in MARKS || node.name === "a" || node.name === "br") {
      line.push(...inline(node, {}));
    } else {
      const isLine = LINES.has(node.name);
      if (isLine) flush();
      node.children.forEach(visit);
      if (isLine) flush();
    }
  };
  parseDocument(html).children.forEach(visit);
  flush();
  // The field does not accept an empty list.
  return blocks.length > 0 ? blocks : [{ type: "paragraph", children: [text("")] }];
}

const isElement = (node: AnyNode): node is Element => node.type === "tag";
const text = (value: string, marks: Marks = {}): TextNode => ({ type: "text", text: value, ...marks });
const link = (url: string, children: TextNode[]): LinkNode => ({ type: "link", url, children });
const raw = (node: AnyNode): string =>
  node.type === "text" ? node.data : "children" in node ? node.children.map(raw).join("") : "";

function inline(node: AnyNode, marks: Marks): Inline[] {
  if (node.type === "text") return [text(node.data.replace(/\s+/g, " "), marks)];
  if (!isElement(node)) return [];
  if (node.name === "br") return [text("\n", marks)];
  if (node.name === "img") return node.attribs.alt ? [text(node.attribs.alt, marks)] : [];
  const inner = { ...marks, ...MARKS[node.name] };
  const children = node.children.flatMap((child) => inline(child, inner));
  const href = node.name === "a" ? node.attribs.href : undefined;
  if (!href) return children;
  const words = children.filter((child) => child.type === "text");
  return [link(href, words.length > 0 ? words : [text(href)])];
}

const inlines = (node: AnyNode): Inline[] =>
  tidy("children" in node ? node.children.flatMap((child) => inline(child, {})) : []);

/** Blocks needs a text at both ends of a line and between two links. */
function tidy(nodes: Inline[]): Inline[] {
  const out: Inline[] = [];
  for (const node of nodes) {
    if (node.type === "text" && node.text === "") continue;
    if (node.type === "link" && out.at(-1)?.type !== "text") out.push(text(""));
    out.push(node);
  }
  const [first] = out;
  if (first?.type === "text") out[0] = { ...first, text: first.text.replace(/^ +/, "") };
  const last = out.at(-1);
  if (last?.type === "text") out[out.length - 1] = { ...last, text: last.text.replace(/ +$/, "") };
  if (out.at(-1)?.type !== "text") out.push(text(""));
  // An empty text has a use only next to a link.
  return out.filter((node, i) => node.type === "link" || node.text || (out[i - 1] ?? out[i + 1])?.type !== "text");
}

function list(node: Element, indentLevel: number): ListNode {
  const children: ListNode["children"] = [];
  for (const item of node.children) {
    if (!isElement(item) || item.name !== "li") continue;
    const parts = item.children.flatMap((child) => (isElement(child) && child.name === "p" ? child.children : [child]));
    const isList = (child: AnyNode): child is Element =>
      isElement(child) && (child.name === "ul" || child.name === "ol");
    const own = tidy(parts.filter((part) => !isList(part)).flatMap((part) => inline(part, {})));
    children.push({ type: "list-item", children: own });
    children.push(...parts.filter(isList).map((part) => list(part, indentLevel + 1)));
  }
  return { type: "list", format: node.name === "ol" ? "ordered" : "unordered", indentLevel, children };
}

function imageBlock(node: Element, imageOf: (url: string) => Record<string, unknown> | undefined): Block {
  const { src = "", alt = "" } = node.attribs;
  const image = imageOf(src);
  return image
    ? { type: "image", image: { ...image, alternativeText: alt }, children: [text("")] }
    : { type: "paragraph", children: [text(""), link(src, [text(alt || src)]), text("")] };
}
