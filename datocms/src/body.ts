import { emptyBody, readText, type Body } from "../../shared/report.ts";
import type { Field } from "./fields.ts";

export interface Asset {
  filename: string;
  /** The alt text that a record shows when it has none of its own. */
  alt: string | null;
}

/** What the reader needs from the project. `undefined` is an asset or a model that is not loaded yet. */
export interface Project {
  blockFields: (blockModelId: string) => Field[] | undefined;
  asset: (uploadId: string) => Asset | undefined;
}

/** A node in the form of a Structured Text field. A text has its marks as keys that are `true`. */
interface Node {
  type?: string;
  text?: string;
  level?: number;
  url?: string;
  code?: boolean | string;
  children?: Node[];
  [key: string]: unknown;
}

interface FileValue {
  upload_id: string;
  alt?: string | null;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isFile = (value: unknown): value is FileValue => isObject(value) && typeof value.upload_id === "string";

/** Reads the value of a field, with the blocks and the images in it. */
export function readBody(value: unknown, type: string, project: Project): Body {
  const body = emptyBody();
  collect(value, type, project, body);
  return body;
}

function collect(value: unknown, type: string, project: Project, body: Body): void {
  if (type === "text" && typeof value === "string") {
    const { headings, images, links, blocks } = readText(value);
    body.headings.push(...headings);
    body.images.push(...images);
    body.links.push(...links);
    body.blocks.push(...blocks);
  } else if (type === "structured_text" && Array.isArray(value)) {
    for (const node of value as Node[]) collectNode(node, project, body);
  } else if ((type === "rich_text" || type === "single_block") && value) {
    for (const block of Array.isArray(value) ? value : [value]) if (isObject(block)) collectBlock(block, project, body);
  } else if (type === "file" || type === "gallery") {
    for (const file of (Array.isArray(value) ? value : [value]).filter(isFile)) {
      const asset = project.asset(file.upload_id);
      if (asset) body.images.push({ src: asset.filename, alt: file.alt || asset.alt || null });
    }
  }
}

function collectBlock(block: Record<string, unknown>, project: Project, body: Body): void {
  const model = block.itemTypeId ?? block.blockModelId;
  for (const { attributes } of (typeof model === "string" && project.blockFields(model)) || []) {
    collect(block[attributes.api_key], attributes.field_type, project, body);
  }
}

const textOf = (node: Node, withCode: boolean): string => {
  if (typeof node.text === "string") return withCode || !node.code ? node.text : "";
  return (node.children ?? []).map((child) => textOf(child, withCode)).join("");
};
const linksIn = (node: Node): { href: string; text: string }[] =>
  node.type === "link" ? [{ href: node.url ?? "", text: textOf(node, true) }] : (node.children ?? []).flatMap(linksIn);

function collectNode(node: Node, project: Project, body: Body): void {
  switch (node.type) {
    case "heading":
      body.headings.push({ level: node.level ?? 1, text: textOf(node, true) });
      break;
    case "paragraph": {
      const links = linksIn(node);
      body.links.push(...links);
      const text = textOf(node, false);
      if (text.trim()) body.blocks.push({ text: text.replace(/\n/g, " "), links: links.map(({ href }) => href) });
      break;
    }
    case "block":
      collectBlock(node, project, body);
      break;
    case "code":
      break;
    default:
      for (const child of node.children ?? []) collectNode(child, project, body);
  }
}

/** The ids of the assets and of the block models in a value, at each depth. */
export function idsIn(value: unknown): { uploads: string[]; blockModels: string[] } {
  const uploads = new Set<string>();
  const blockModels = new Set<string>();
  const visit = (part: unknown) => {
    if (Array.isArray(part)) return part.forEach(visit);
    if (!isObject(part)) return;
    if (isFile(part)) uploads.add(part.upload_id);
    const model = part.itemTypeId ?? (part.type === "block" ? part.blockModelId : undefined);
    if (typeof model === "string") blockModels.add(model);
    Object.values(part).forEach(visit);
  };
  visit(value);
  return { uploads: [...uploads].sort(), blockModels: [...blockModels].sort() };
}
