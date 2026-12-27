import type { Document } from "@birchseek/checks";
import { parseHtml } from "@birchseek/checks/html";
import { parseMarkdown } from "@birchseek/checks/markdown";

import type { BodyFormat, Settings } from "../../shared/settings.ts";

/** The answer of the fields route. */
export interface CheckedFields {
  contentType: string;
  fields: Settings["fields"];
  seo: string | null;
  format: BodyFormat;
}

/** Reads an entry for the checks. */
export function toDocument(values: Record<string, unknown>, { fields, seo, format }: CheckedFields): Document {
  const read = (name: string | undefined, from: Record<string, unknown> = values) => {
    const value = name === undefined ? undefined : from[name];
    return typeof value === "string" && value.trim() ? value : null;
  };
  const component = seo && typeof values[seo] === "object" && values[seo] ? (values[seo] as Record<string, unknown>) : {};
  const body = values[fields.body ?? ""];
  return {
    ...readBody(body, format),
    title: read("metaTitle", component) ?? read(fields.metaTitle) ?? read(fields.title),
    description: read("metaDescription", component) ?? read(fields.metaDescription) ?? read(fields.excerpt),
    // The site prints the title of the entry above the body.
    titleIsHeading: true,
  };
}

function readBody(body: unknown, format: BodyFormat): Document {
  if (format === "blocks") return blocksDocument(Array.isArray(body) ? (body as Node[]) : []);
  const text = typeof body === "string" ? body : "";
  return format === "html" ? parseHtml(text) : parseMarkdown(text);
}

interface Node {
  type: string;
  text?: string;
  code?: boolean;
  level?: number;
  url?: string;
  image?: { url?: string; alternativeText?: string | null };
  children?: Node[];
}

const plain = (node: Node): string => node.text ?? node.children?.map(plain).join("") ?? "";
const prose = (node: Node): string => (node.code ? "" : (node.text ?? node.children?.map(prose).join("") ?? ""));

function blocksDocument(nodes: Node[]): Document {
  const document: Document = { title: null, description: null, headings: [], images: [], links: [], blocks: [] };
  const visit = (node: Node) => {
    if (node.type === "heading") document.headings.push({ level: node.level ?? 2, text: plain(node) });
    else if (node.type === "image") {
      document.images.push({ src: node.image?.url ?? "", alt: node.image?.alternativeText || null });
    } else if (node.type === "list") node.children?.forEach(visit);
    else if (node.type !== "code") {
      const links = (node.children ?? []).filter((child) => child.type === "link");
      document.links.push(...links.map((link) => ({ href: link.url ?? "", text: plain(link) })));
      document.blocks.push({ text: prose(node), links: links.map((link) => link.url ?? "") });
    }
  };
  nodes.forEach(visit);
  return document;
}
