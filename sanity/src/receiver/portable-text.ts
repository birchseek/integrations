import { readBlocks, type HtmlBlock, type ListBlock, type Mark, type Span } from "../../../shared/html-blocks.ts";

/** A block of Portable Text. */
export interface PortableTextNode {
  _type: string;
  _key: string;
  [field: string]: unknown;
}

export interface PortableTextOptions {
  /** The image to store for an address. Without one the image becomes a link. */
  imageOf?: (src: string, alt: string) => Record<string, unknown> | undefined;
  /** The type of a table with rows of text cells, as `@sanity/table` has. Without it each row is a paragraph. */
  tableType?: string;
}

const DECORATORS: Record<Mark, string> = {
  bold: "strong",
  italic: "em",
  underline: "underline",
  strikethrough: "strike-through",
  code: "code",
};

/** Turns the HTML of an article into Portable Text. The same HTML gives the same keys. */
export function toPortableText(html: string, { imageOf, tableType }: PortableTextOptions = {}): PortableTextNode[] {
  let count = 0;
  const key = () => `b${(count++).toString(36)}`;

  const textBlock = (spans: Span[], rest: Record<string, unknown> = {}): PortableTextNode => {
    const markDefs: PortableTextNode[] = [];
    const children = spans.map(({ text, marks, href }) => {
      const names = marks.map((mark) => DECORATORS[mark]);
      if (href) {
        let link = markDefs.find((mark) => mark.href === href);
        if (!link) markDefs.push((link = { _type: "link", _key: key(), href }));
        names.push(link._key);
      }
      return { _type: "span", _key: key(), text, marks: names };
    });
    // Sanity keeps an empty span in an empty block.
    if (children.length === 0) children.push({ _type: "span", _key: key(), text: "", marks: [] });
    return { _type: "block", _key: key(), style: "normal", markDefs, children, ...rest };
  };

  const listBlocks = ({ ordered, items }: ListBlock, level = 1): PortableTextNode[] =>
    items.flatMap(({ spans, lists }) => [
      textBlock(spans, { listItem: ordered ? "number" : "bullet", level }),
      ...lists.flatMap((inner) => listBlocks(inner, level + 1)),
    ]);

  const convert = (block: HtmlBlock): PortableTextNode[] => {
    switch (block.kind) {
      case "paragraph":
        return [textBlock(block.spans)];
      case "heading":
        return [textBlock(block.spans, { style: `h${block.level}` })];
      case "quote":
        return [textBlock(block.spans, { style: "blockquote" })];
      case "list":
        return listBlocks(block);
      case "table":
        if (tableType) {
          const rows = block.rows.map((row) => ({
            _type: "tableRow",
            _key: key(),
            cells: row.map(({ spans }) => spans.map(({ text }) => text).join("")),
          }));
          return [{ _type: tableType, _key: key(), rows }];
        }
        return block.rows.map((row) =>
          textBlock(row.flatMap(({ spans }, i) => (i > 0 ? [{ text: " | ", marks: [] }, ...spans] : spans))),
        );
      case "image": {
        const image = imageOf?.(block.src, block.alt);
        if (image) return [{ _type: "image", ...image, _key: key() }];
        return [textBlock([{ text: block.alt || block.src, marks: [], href: block.src }])];
      }
      case "video":
        return [textBlock([{ text: block.title, marks: [], href: block.url }])];
      case "code":
        return [textBlock([{ text: block.text, marks: ["code"] }])];
      case "rule":
        return [];
    }
  };
  return readBlocks(html).flatMap(convert);
}
