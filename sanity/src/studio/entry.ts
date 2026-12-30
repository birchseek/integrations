import { emptyBody, readText, type Body, type Entry } from "../../../shared/report.ts";
import { valueAt } from "../fields.ts";
import type { CheckedType } from "./plugin.ts";

/** Reads a document for the checks. */
export function toEntry(document: Record<string, unknown>, { fields, altField = "alt" }: CheckedType): Entry {
  // A page without its own meta title shows the title of the document.
  const first = (...paths: (string | undefined)[]) => {
    const known = paths.filter((path) => path !== undefined);
    if (known.length === 0) return undefined;
    const texts = known.map((path) => valueAt(document, path));
    return texts.find((value): value is string => typeof value === "string" && value.trim() !== "") ?? null;
  };
  const body = valueAt(document, fields.body);
  return {
    title: first(fields.metaTitle, fields.title),
    description: first(fields.metaDescription, fields.excerpt),
    slug: fields.slug && first(`${fields.slug}.current`),
    keyword: first(fields.keyword),
    body: typeof body === "string" ? readText(body) : Array.isArray(body) ? readPortableText(body, altField) : null,
  };
}

interface Node {
  _type?: string;
  style?: string;
  text?: string;
  marks?: string[];
  children?: Node[];
  markDefs?: { _key: string; href?: string }[];
  asset?: { _ref?: string };
  [field: string]: unknown;
}

export function readPortableText(nodes: Node[], altField: string): Body {
  const body = emptyBody();
  for (const node of nodes) {
    const level = /^h([1-6])$/.exec(node.style ?? "")?.[1];
    const children = node.children ?? [];
    if (level) body.headings.push({ level: Number(level), text: children.map(({ text }) => text ?? "").join("") });
    else if (node.asset) {
      const alt = node[altField];
      // An asset id says nothing to an editor.
      body.images.push({ src: `no. ${body.images.length + 1} in the text`, alt: typeof alt === "string" && alt ? alt : null });
    } else if (node.children) {
      const links = (node.markDefs ?? []).flatMap(({ _key, href }) => {
        const text = children.filter(({ marks }) => marks?.includes(_key)).map((child) => child.text ?? "");
        return href && text.length > 0 ? [{ href, text: text.join("") }] : [];
      });
      body.links.push(...links);
      const text = children.map((child) => (child.marks?.includes("code") ? "" : (child.text ?? ""))).join("");
      if (text.trim()) body.blocks.push({ text: text.replace(/\n/g, " "), links: links.map(({ href }) => href) });
    }
  }
  return body;
}
