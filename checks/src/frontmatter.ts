import { isMap, isScalar, parseDocument } from "yaml";

import type { Span } from "./document.ts";

export interface Field {
  value: string;
  at: Span;
}

export interface Frontmatter {
  /** The offset where the article text starts. */
  end: number;
  /** The first of the fields that has a text. A dot goes into a nested object: `seo.title`. */
  first: (fields: readonly string[]) => Field | null;
}

/** Reads YAML between `---` lines, or TOML between `+++` lines. */
export function readFrontmatter(source: string): Frontmatter | null {
  const match = /^\uFEFF?(---|\+\+\+)[ \t]*\r?\n([\s\S]*?)(?:^|\r?\n)\1[ \t]*(?:\r?\n|$)/m.exec(source);
  if (!match || match.index !== 0) return null;
  const text = match[2]!;
  const start = source.indexOf("\n") + 1;
  const read = match[1] === "---" ? yamlField(text) : (path: string) => tomlField(text, path);
  return {
    end: match[0].length,
    first: (fields) => {
      for (const path of fields) {
        const field = read(path);
        if (field?.value.trim()) {
          return {
            value: field.value,
            at: { start: start + field.at.start, end: start + field.at.end },
          };
        }
      }
      return null;
    },
  };
}

function yamlField(text: string): (path: string) => Field | null {
  const document = parseDocument(text, { logLevel: "silent" });
  return (path) => {
    const node = isMap(document.contents) ? document.getIn(path.split("."), true) : null;
    if (!isScalar(node) || node.value === null || !node.range) return null;
    return { value: String(node.value), at: { start: node.range[0], end: node.range[1] } };
  };
}

/** One-line strings only. A title or a description is one. */
function tomlField(text: string, path: string): Field | null {
  const keys = path.split(".");
  const key = keys.pop()!;
  const table = keys.join(".");
  let current = "";
  let offset = 0;
  for (const line of text.split("\n")) {
    current = /^\s*\[([^[\]]+)\]/.exec(line)?.[1]?.trim() ?? current;
    const match = /^(\s*([\w-]+)\s*=\s*)("(?:[^"\\]|\\.)*"|'[^']*')/.exec(line);
    if (match && current === table && match[2] === key) {
      const start = offset + match[1]!.length;
      return { value: unquote(match[3]!), at: { start, end: start + match[3]!.length } };
    }
    offset += line.length + 1;
  }
  return null;
}

function unquote(text: string): string {
  if (text.startsWith("'")) return text.slice(1, -1);
  try {
    return JSON.parse(text) as string;
  } catch {
    return text.slice(1, -1);
  }
}
