import { emptyBody, readText, type Body, type Entry } from "../../../shared/report.ts";
import type { LexicalNode, LexicalState } from "../article/lexical.ts";
import type { FieldPaths } from "../options.ts";

/** `undefined` is an image whose alt text is not known yet. */
export type AltOf = (upload: { relationTo: string; id: string }) => string | null | undefined;

/** Reads the values of the form for the checks. */
export function toEntry(valueOf: (path: string) => unknown, paths: FieldPaths, altOf: AltOf): Entry {
  // A page without its own meta title shows the title of the entry.
  const first = (...candidates: (string | undefined)[]) => {
    const known = candidates.filter((path) => path !== undefined);
    if (known.length === 0) return undefined;
    return known.map(valueOf).find((value): value is string => typeof value === "string" && value.trim() !== "") ?? null;
  };
  const body = valueOf(paths.body);
  return {
    title: first(paths.metaTitle, paths.title),
    description: first(paths.metaDescription, paths.excerpt),
    slug: first(paths.slug),
    keyword: first(paths.keyword),
    body: typeof body === "string" ? readText(body) : isState(body) ? readState(body, altOf) : null,
  };
}

const isState = (value: unknown): value is LexicalState =>
  typeof value === "object" && value !== null && Array.isArray((value as Partial<LexicalState>).root?.children);

/** The files that a text shows, by collection and id. */
export function uploadsIn(value: unknown): { relationTo: string; id: string }[] {
  if (!isState(value)) return [];
  const visit = (node: LexicalNode): { relationTo: string; id: string }[] => [
    ...(node.type === "upload" ? [uploadOf(node)] : []),
    ...(node.children ?? []).flatMap(visit),
  ];
  return visit(value.root);
}

const uploadOf = ({ relationTo, value }: LexicalNode) => ({
  relationTo: String(relationTo),
  id: String(typeof value === "object" && value !== null ? (value as { id: unknown }).id : value),
});

const CODE = 16;

export function readState({ root }: LexicalState, altOf: AltOf): Body {
  const body = emptyBody();
  const textOf = (node: LexicalNode, withCode: boolean): string => {
    if (node.type === "linebreak") return " ";
    if (typeof node.text === "string") return withCode || !(Number(node.format) & CODE) ? node.text : "";
    return (node.children ?? []).map((child) => textOf(child, withCode)).join("");
  };
  const linksIn = (node: LexicalNode): { href: string; text: string }[] => {
    if (node.type !== "link" && node.type !== "autolink") return (node.children ?? []).flatMap(linksIn);
    const fields = node.fields as { linkType?: string; url?: string } | undefined;
    // A link to an entry of the site has no address here.
    return fields?.linkType === "internal" || !fields?.url ? [] : [{ href: fields.url, text: textOf(node, true) }];
  };
  const visit = (node: LexicalNode) => {
    const children = node.children ?? [];
    if (node.type === "heading") {
      body.headings.push({ level: Number(String(node.tag).slice(1)), text: textOf(node, true) });
    } else if (node.type === "upload") {
      const upload = uploadOf(node);
      const alt = altOf(upload);
      // The editor of an image without a text sees `null`, not a decorative image.
      if (alt !== undefined) body.images.push({ src: `${upload.relationTo}/${upload.id}`, alt: alt || null });
    } else if (["paragraph", "quote", "listitem"].includes(node.type) && !children.some(({ type }) => type === "list")) {
      const links = linksIn(node);
      body.links.push(...links);
      const text = textOf(node, false);
      if (text.trim()) body.blocks.push({ text, links: links.map(({ href }) => href) });
    } else if (node.type !== "table") children.forEach(visit);
  };
  visit(root);
  return body;
}
