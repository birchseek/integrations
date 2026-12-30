import { check, type CheckOptions, type Finding } from "../check.ts";
import type { Document, Span } from "../document.ts";
import { parseMarkdown, type MarkdownOptions } from "../markdown.ts";
import { closestFile, fileExists } from "./files.ts";

export interface Post {
  source: string;
  mdx: boolean;
  /** `null` when the post is not on this disk, and then no file link is checked. */
  folder: string | null;
}

export interface PostOptions {
  read: Omit<MarkdownOptions, "mdx">;
  check: Omit<CheckOptions, "exists">;
}

/** A change that needs no decision. */
export interface Fix {
  title: string;
  at: Span;
  text: string;
}

export interface Problem extends Finding {
  fix?: Fix;
}

export function checkPost(post: Post, options: PostOptions): Problem[] {
  const document = parseMarkdown(post.source, { ...options.read, mdx: post.mdx });
  const { folder } = post;
  const exists = folder === null ? undefined : (href: string) => fileExists(folder, href);
  const findings = check(document, { ...options.check, exists });
  return [...findings, ...checkAltTexts(document, post, options)].map((finding) => ({
    ...finding,
    fix: fixFor(finding, document, post),
  }));
}

/** `check` reads `![](a.png)` as a decorative image. In a post, it is an image with no alt text. */
function checkAltTexts({ images }: Document, { source }: Post, { check: { rules } }: PostOptions): Finding[] {
  const severity = rules?.["image-alt"] ?? "warning";
  if (severity === "off") return [];
  return images.flatMap(({ src, alt, at }, index) =>
    alt === "" && at && source.startsWith("![", at.start)
      ? [{ rule: "image-alt", severity, message: `The image "${src}" has no alt text.`, at, target: { kind: "image", index } }]
      : [],
  );
}

function fixFor(finding: Finding, document: Document, post: Post): Fix | undefined {
  const { rule, target, at } = finding;
  if (!target || !at) return undefined;
  const written = post.source.slice(at.start, at.end);
  if (target.kind === "heading") {
    const marks = /^#+/.exec(written)?.[0];
    if (!marks) return undefined;
    const level = (to: number): Fix => ({
      title: `Make it an h${to}`,
      at: { start: at.start, end: at.start + marks.length },
      text: "#".repeat(to),
    });
    if (rule === "heading-empty") return { title: "Remove the empty heading", at, text: "" };
    if (rule === "h1-multiple") return level(2);
    // The rule compares with the heading before, or with the h1 that the site shows.
    if (rule === "heading-order") return level((document.headings[target.index - 1]?.level ?? 1) + 1);
  }
  if (rule === "link-broken" && target.kind !== "block") {
    const old = target.kind === "image" ? document.images[target.index]?.src : document.links[target.index]?.href;
    const better = old && betterLink(old, document, post.folder);
    const offset = better ? written.lastIndexOf(old) : -1;
    if (!better || offset < 0) return undefined;
    const start = at.start + offset;
    return { title: `Change to "${better}"`, at: { start, end: start + old.length }, text: better };
  }
  return undefined;
}

function betterLink(href: string, { anchors }: Document, folder: string | null): string | null {
  if (!href.startsWith("#")) return folder === null ? null : closestFile(folder, href);
  const [anchor, another] = (anchors ?? []).filter((id) => id.toLowerCase() === href.slice(1).toLowerCase());
  return anchor && !another ? `#${anchor}` : null;
}
