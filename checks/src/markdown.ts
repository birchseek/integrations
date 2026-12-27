import type { Definition, Nodes, Parents } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";

import { UNKNOWN_SOURCE, type Block, type Document, type Span } from "./document.ts";
import { readFrontmatter } from "./frontmatter.ts";
import { EXPRESSION, maskMdx, SPREAD } from "./mdx.ts";
import { tags } from "./tags.ts";

export interface MarkdownOptions {
  /** The text is MDX: it can have imports, expressions and components. */
  mdx?: boolean;
  /** The frontmatter fields that can have the title of the page, best first. */
  titleFields?: readonly string[];
  /** The frontmatter fields that can have the meta description, best first. */
  descriptionFields?: readonly string[];
  /**
   * `true` when the site prints the frontmatter title as the h1, `false` when it does not. Leave it
   * out when you do not know.
   */
  titleIsHeading?: boolean;
}

export const TITLE_FIELDS: readonly string[] = [
  "seo.title",
  "seo.metaTitle",
  "metaTitle",
  "meta_title",
  "seoTitle",
  "seo_title",
  "pageTitle",
  "title",
];
export const DESCRIPTION_FIELDS: readonly string[] = [
  "seo.description",
  "seo.metaDescription",
  "metaDescription",
  "meta_description",
  "seoDescription",
  "seo_description",
  "description",
  "excerpt",
  "summary",
];

/**
 * Without the transforms, which look a second time for bare addresses with a lookbehind. Safari has
 * no lookbehind before 16.4, and the first look misses only an address after an open `[`.
 */
const GFM = gfmFromMarkdown().map(({ transforms: _transforms, ...extension }) => extension);

const IMAGE_TAG = /^(?:img|Image|Picture)$/;

/** Reads a Markdown or MDX file. */
export function parseMarkdown(source: string, options: MarkdownOptions = {}): Document {
  const frontmatter = readFrontmatter(source);
  const start = frontmatter?.end ?? 0;
  const body = source.slice(start);
  // Spaces in place of the frontmatter keep each offset equal to the offset in the file.
  const text = source.slice(0, start).replace(/[^\n]/g, " ") + (options.mdx ? maskMdx(body) : body);
  const tree = fromMarkdown(text, {
    extensions: [gfm(), ...(options.mdx ? [{ disable: { null: ["codeIndented"] } }] : [])],
    mdastExtensions: GFM,
  });

  const title = frontmatter?.first(options.titleFields ?? TITLE_FIELDS);
  const description = frontmatter?.first(options.descriptionFields ?? DESCRIPTION_FIELDS);
  const document: Document = {
    title: title?.value ?? null,
    titleAt: title?.at,
    description: description?.value ?? null,
    descriptionAt: description?.at,
    headings: [],
    images: [],
    links: [],
    blocks: [],
    titleIsHeading: title ? options.titleIsHeading : undefined,
  };
  const reader = new Reader(document, text);
  reader.read(tree);
  if (!reader.hasComponents) document.anchors = [...reader.anchors];

  if (!title) {
    const main = document.headings.find((heading) => heading.level === 1);
    document.title = main?.text ?? null;
    document.titleAt = main?.at;
  }
  return document;
}

class Reader {
  readonly anchors = new Set<string>();
  /** A component can print an id that the text does not show. */
  hasComponents = false;
  private readonly document: Document;
  private readonly text: string;
  private readonly definitions = new Map<string, Definition>();

  constructor(document: Document, text: string) {
    this.document = document;
    this.text = text;
  }

  read(root: Parents) {
    this.define(root);
    this.visit(root);
  }

  private define(node: Parents) {
    for (const child of node.children) {
      if (child.type === "definition" && !this.definitions.has(child.identifier)) {
        this.definitions.set(child.identifier, child);
      } else if ("children" in child) this.define(child);
    }
  }

  private visit(node: Nodes) {
    const at = span(node);
    const { headings, images, links, blocks } = this.document;
    switch (node.type) {
      case "heading": {
        const raw = plainText(node);
        const id = /\s*\{#([\w-]+)\}\s*$/.exec(raw);
        const text = id ? raw.slice(0, id.index) : raw;
        headings.push({ level: node.depth, text, at });
        this.anchors.add(id?.[1] ?? this.slug(text));
        break;
      }
      case "paragraph":
        blocks.push(this.block(node));
        break;
      // Markdown has no way to leave the alt text out, so an empty one is a forgotten one. A
      // decorative image can be an `<img alt="">`.
      case "image":
        images.push({ src: node.url, alt: node.alt || null, at });
        break;
      case "imageReference":
        images.push({
          src: this.definitions.get(node.identifier)?.url ?? "",
          alt: node.alt || null,
          at,
        });
        break;
      case "link":
        links.push({ href: node.url, text: plainText(node), at });
        break;
      case "linkReference": {
        const href = this.definitions.get(node.identifier)?.url;
        if (href !== undefined) links.push({ href, text: plainText(node), at });
        break;
      }
      case "html":
        this.html(node.value, at.start);
        break;
      case "footnoteDefinition":
        // A footnote is a source, so its own text needs none.
        for (const child of node.children) this.visitChildren(child);
        return;
    }
    this.visitChildren(node);
  }

  private visitChildren(node: Nodes) {
    if ("children" in node) for (const child of node.children) this.visit(child);
  }

  private html(html: string, offset: number) {
    const { headings, images, links } = this.document;
    for (const { name, attributes, start, end } of tags(html)) {
      const at = { start: offset + start, end: offset + end };
      const id = attributes.get("id") ?? attributes.get("name");
      if (id) this.anchors.add(id);
      if (IMAGE_TAG.test(name)) {
        const spread = [...attributes.keys()].some((key) => key.startsWith(SPREAD.repeat(3)));
        const src = attributes.get("src") ?? "";
        images.push({
          src: src.includes(EXPRESSION) ? UNKNOWN_SOURCE : src,
          alt: attributes.get("alt") ?? (spread ? "" : null),
          at,
        });
      } else if (name === "a") {
        const href = attributes.get("href");
        if (href && !href.includes(EXPRESSION)) links.push({ href, text: "", at });
      } else if (/^h[1-6]$/i.test(name)) {
        const close = html.toLowerCase().indexOf(`</${name.toLowerCase()}`, end);
        const inner = close < 0 ? html.slice(end) : html.slice(end, close);
        const text = inner.replace(/<[^>]*>/g, "").trim();
        // The text of a heading inside a paragraph is outside its tag node.
        headings.push({ level: Number(name[1]), text: text || (close < 0 ? "..." : ""), at });
      } else if (/^[A-Z]/.test(name)) this.hasComponents = true;
    }
  }

  private block(paragraph: Parents): Block {
    const block: Block = { text: "", links: [], at: span(paragraph), runs: [] };
    const add = (node: Nodes) => {
      switch (node.type) {
        case "text":
          this.append(block, node.value, span(node).start);
          break;
        case "break":
          block.text += " ";
          break;
        case "link":
          block.links.push(node.url);
          break;
        case "linkReference":
          block.links.push(this.definitions.get(node.identifier)?.url ?? "");
          break;
        case "footnoteReference":
          block.links.push(`#fn-${node.identifier}`);
          break;
        case "html":
          for (const { name, attributes } of tags(node.value)) {
            const href = name === "a" ? attributes.get("href") : undefined;
            if (href) block.links.push(href);
          }
          break;
      }
      if ("children" in node) node.children.forEach(add);
    };
    paragraph.children.forEach(add);
    return block;
  }

  /** The source has marks at the start of a line (`> `) that the text does not have. */
  private append(block: Block, value: string, start: number) {
    let cursor = start;
    for (const line of value.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
      const found = this.text.indexOf(line.trimEnd().slice(0, 12), cursor);
      if (found >= 0 && found - cursor < 40) cursor = found;
      block.runs!.push([block.text.length, cursor]);
      block.text += line.replace("\n", " ");
      cursor += line.length;
    }
  }

  /** The id that GitHub and most site generators give to a heading. */
  private slug(text: string): string {
    const base = text
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
      .replace(/ /g, "-");
    let slug = base;
    for (let n = 1; this.anchors.has(slug); n++) slug = `${base}-${n}`;
    return slug;
  }
}

function span(node: Nodes): Span {
  return { start: node.position!.start.offset!, end: node.position!.end.offset! };
}

function plainText(node: Nodes): string {
  if (node.type === "text" || node.type === "inlineCode") return node.value;
  return "children" in node ? node.children.map(plainText).join("") : "";
}
