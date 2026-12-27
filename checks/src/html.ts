import { Parser } from "htmlparser2";

import type { Block, Document, Heading, Link } from "./document.ts";

/** Elements whose text is not prose of the article. */
const SKIP = new Set(["script", "style", "template", "noscript", "svg", "pre", "code", "table"]);
/** Parts of a page around the article. */
const FRAME = new Set(["nav", "header", "footer", "aside", "form", "button"]);
const BLOCK = new Set(["p", "li", "dd", "blockquote", "figcaption"]);
const HEADING = /^h([1-6])$/;

/**
 * Reads a full HTML page or a piece of HTML. In a full page, headings below the h1 and prose count
 * only inside `main` or `article` when the page has one, and never in the navigation or the footer.
 */
export function parseHtml(html: string): Document & { isArticle: boolean } {
  const region = /<main[\s>]/i.test(html) ? "main" : /<article[\s>]/i.test(html) ? "article" : null;
  const document: Document & { anchors: string[]; isArticle: boolean } = {
    title: null,
    description: null,
    headings: [],
    images: [],
    links: [],
    blocks: [],
    anchors: [],
    isArticle: false,
  };
  const depth = { skip: 0, frame: 0, region: 0, svg: 0 };
  const open: { block: Block; tag: string }[] = [];
  let heading: Heading | null = null;
  let title: string | null = null;
  let link: Link | null = null;
  let jsonLd: string | null = null;

  const inProse = () => (region === null || depth.region > 0) && depth.frame === 0;

  const parser = new Parser(
    {
      onopentag(name, attributes) {
        const at = { start: parser.startIndex, end: parser.endIndex + 1 };
        if (attributes.id) document.anchors.push(attributes.id);
        if (name === "a" && attributes.name) document.anchors.push(attributes.name);
        if (name === "svg") depth.svg++;
        if (SKIP.has(name)) depth.skip++;
        if (name === region) depth.region++;
        // The header of an article has its h1 and its first image.
        if (FRAME.has(name) && !(name === "header" && depth.region > 0)) depth.frame++;

        if (name === "title" && depth.svg === 0 && document.title === null) {
          title = "";
          document.titleAt = at;
        } else if (name === "meta") {
          const key = (attributes.name ?? attributes.property ?? "").toLowerCase();
          if (key === "description" && document.description === null) {
            document.description = attributes.content ?? "";
            document.descriptionAt = at;
          }
          if (key === "og:type" && attributes.content === "article") document.isArticle = true;
        } else if (name === "script" && attributes.type === "application/ld+json") jsonLd = "";
        else if (name === "img") {
          const hidden = attributes["aria-hidden"] === "true" || attributes.role === "presentation";
          document.images.push({
            src: attributes.src ?? "",
            alt: attributes.alt ?? (hidden ? "" : null),
            at,
          });
          if (heading) heading.text += attributes.alt ?? "";
        } else if (name === "a" && attributes.href !== undefined) {
          link = { href: attributes.href, text: "", at };
          document.links.push(link);
          for (const { block } of open) block.links.push(attributes.href);
        } else if (HEADING.test(name)) {
          const level = Number(name[1]);
          if (level === 1 || inProse()) {
            heading = { level, text: "", at };
            document.headings.push(heading);
          }
        } else if (BLOCK.has(name) && inProse() && depth.skip === 0) {
          open.push({ block: { text: "", links: [], at, runs: [] }, tag: name });
        } else if (name === "br") {
          const current = open.at(-1);
          if (current) current.block.text += " ";
        }
      },
      ontext(text) {
        if (title !== null) title += text;
        if (jsonLd !== null) jsonLd += text;
        if (heading) heading.text += text;
        if (link) link.text += text;
        const current = open.at(-1)?.block;
        if (!current || depth.skip > 0 || heading) return;
        current.runs!.push([current.text.length, parser.startIndex]);
        current.text += text.replace(/\s/g, " ");
      },
      onclosetag(name) {
        if (name === "svg") depth.svg--;
        if (SKIP.has(name)) depth.skip--;
        if (name === region) depth.region--;
        if (FRAME.has(name) && !(name === "header" && depth.region > 0)) depth.frame--;
        if (name === "title" && title !== null) {
          document.title = title.replace(/\s+/g, " ").trim();
          title = null;
        } else if (name === "script" && jsonLd !== null) {
          if (/"@type"\s*:\s*\[?\s*"(?:\w*Article|BlogPosting)"/.test(jsonLd)) {
            document.isArticle = true;
          }
          jsonLd = null;
        } else if (name === "a") link = null;
        else if (HEADING.test(name)) {
          // Some generators put a link with only a zero-width space in each heading.
          if (heading) heading.text = heading.text.replace(/\u200B/g, "").replace(/\s+/g, " ").trim();
          heading = null;
        } else if (open.at(-1)?.tag === name) {
          const { block } = open.pop()!;
          if (block.text.trim()) document.blocks.push(block);
        }
      },
    },
    { decodeEntities: true, lowerCaseTags: true },
  );
  parser.end(html);
  // The title of a page is in its head, so the page needs an h1 of its own.
  if (document.title !== null) document.titleIsHeading = false;
  return document;
}
