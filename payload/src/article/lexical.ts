import { randomBytes } from "node:crypto";

import { readBlocks, type HtmlBlock, type ListBlock, type Mark, type Span } from "../../../shared/html-blocks.ts";

/** A node of the state that Payload's Lexical editor stores. */
export interface LexicalNode {
  type: string;
  version: number;
  children?: LexicalNode[];
  [key: string]: unknown;
}
export interface LexicalState {
  root: LexicalNode;
}

/** An upload node points to its file by collection and id. */
export interface Upload {
  relationTo: string;
  id: number | string;
}

export interface LexicalOptions {
  /** The keys of the features that the editor of the field has. It cannot open a node of another one. */
  features: ReadonlySet<string>;
  /** The file of an address, when it is in the upload collection. */
  uploadOf: (src: string) => Upload | undefined;
}

const FORMATS: Record<Mark, [bit: number, feature: string]> = {
  bold: [1, "bold"],
  italic: [2, "italic"],
  strikethrough: [4, "strikethrough"],
  underline: [8, "underline"],
  code: [16, "inlineCode"],
};

export function toLexical(html: string, options: LexicalOptions): LexicalState {
  const children = readBlocks(html).flatMap((block) => blockNodes(block, options));
  return { root: element("root", children.length > 0 ? children : [paragraph([])]) };
}

const element = (type: string, children: LexicalNode[], rest: Record<string, unknown> = {}): LexicalNode => ({
  type,
  version: 1,
  direction: null,
  format: "",
  indent: 0,
  children,
  ...rest,
});
const paragraph = (children: LexicalNode[]) => element("paragraph", children, { textFormat: 0, textStyle: "" });
/** Payload gives each node with fields an id of this form. */
const nodeId = () => randomBytes(12).toString("hex");

function blockNodes(block: HtmlBlock, options: LexicalOptions): LexicalNode[] {
  const { features, uploadOf } = options;
  const line = (spans: Span[]) => paragraph(inline(spans, features));
  switch (block.kind) {
    case "paragraph":
      return [line(block.spans)];
    case "heading":
      return features.has("heading")
        ? [element("heading", inline(block.spans, features), { tag: `h${block.level}` })]
        : [line(block.spans)];
    case "quote":
      return [features.has("blockquote") ? element("quote", inline(block.spans, features)) : line(block.spans)];
    case "list":
      return features.has(block.ordered ? "orderedList" : "unorderedList")
        ? [list(block, features)]
        : listLines(block).map(line);
    case "table":
      return features.has("experimental_table")
        ? [element("table", block.rows.map((row) => tableRow(row, features)))]
        : block.rows.map((row) =>
            line(row.flatMap(({ spans }, i) => (i > 0 ? [{ text: " | ", marks: [] }, ...spans] : spans))),
          );
    case "image": {
      const file = features.has("upload") ? uploadOf(block.src) : undefined;
      if (!file) return [line([{ text: block.alt || block.src, marks: [], href: block.src }])];
      return [
        { type: "upload", version: 3, format: "", id: nodeId(), relationTo: file.relationTo, value: file.id, fields: {} },
      ];
    }
    case "video":
      return [line([{ text: block.title, marks: [], href: block.url }])];
    case "code":
      return [line([{ text: block.text, marks: ["code"] }])];
    case "rule":
      return features.has("horizontalRule") ? [{ type: "horizontalrule", version: 1 }] : [];
  }
}

function inline(spans: Span[], features: ReadonlySet<string>): LexicalNode[] {
  return spans.flatMap(({ text, marks, href }) => {
    const format = marks.reduce((bits, mark) => {
      const [bit, feature] = FORMATS[mark];
      return features.has(feature) ? bits | bit : bits;
    }, 0);
    const nodes = text.split("\n").flatMap((part, i): LexicalNode[] => [
      ...(i > 0 ? [{ type: "linebreak", version: 1 }] : []),
      ...(part ? [{ type: "text", version: 1, text: part, format, style: "", mode: "normal", detail: 0 }] : []),
    ]);
    if (!href || !features.has("link")) return nodes;
    return [
      element("link", nodes, { version: 3, id: nodeId(), fields: { linkType: "custom", newTab: false, url: href } }),
    ];
  });
}

function list({ ordered, items }: ListBlock, features: ReadonlySet<string>, indent = 0): LexicalNode {
  const children: LexicalNode[] = [];
  // Lexical keeps an inner list in an item of its own, and that item has no number.
  let value = 1;
  for (const { spans, lists } of items) {
    children.push(element("listitem", inline(spans, features), { value: value++, indent }));
    for (const inner of lists) {
      children.push(element("listitem", [list(inner, features, indent + 1)], { value, indent }));
    }
  }
  return element("list", children, { listType: ordered ? "number" : "bullet", tag: ordered ? "ol" : "ul", start: 1 });
}

const listLines = ({ items }: ListBlock): Span[][] =>
  items.flatMap(({ spans, lists }) => [spans, ...lists.flatMap(listLines)]);

function tableRow(row: { header: boolean; spans: Span[] }[], features: ReadonlySet<string>): LexicalNode {
  return element(
    "tablerow",
    row.map(({ header, spans }) =>
      element("tablecell", [paragraph(inline(spans, features))], {
        headerState: header ? 1 : 0,
        colSpan: 1,
        rowSpan: 1,
        backgroundColor: null,
      }),
    ),
  );
}
