import { check, type CheckOptions, type Document, type Finding, type Span } from "@birchseek/checks";
import { parseMarkdown, type MarkdownOptions } from "@birchseek/checks/markdown";

import { closestFile, fileExists } from "./links.ts";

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
  return [...findings, ...checkImages(document, post, options, exists)].map((finding) => ({
    ...finding,
    fix: fixFor(finding, document, post),
  }));
}

/**
 * Two things that `check` leaves out: `![](a.png)`, which it reads as a decorative image, and an
 * image file that does not exist.
 */
function checkImages(
  { images }: Document,
  { source }: Post,
  { check: { rules } }: PostOptions,
  exists: CheckOptions["exists"],
): Finding[] {
  const findings: Finding[] = [];
  images.forEach(({ src, alt, at }, index) => {
    const place = { at, target: { kind: "image" as const, index } };
    const altRule = rules?.["image-alt"] ?? "warning";
    if (altRule !== "off" && alt === "" && at && source.startsWith("![", at.start)) {
      findings.push({
        rule: "image-alt",
        severity: altRule,
        message: `The image "${src}" has no alt text.`,
        ...place,
      });
    }
    const linkRule = rules?.["link-broken"] ?? "error";
    if (linkRule !== "off" && src && exists?.(src) === false) {
      findings.push({
        rule: "link-broken",
        severity: linkRule,
        message: `The image file "${src}" does not exist.`,
        ...place,
      });
    }
  });
  return findings;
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
