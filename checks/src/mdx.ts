/**
 * Turns MDX into Markdown of the same length, so that each offset stays correct: imports, exports
 * and expressions become spaces, and `name={value}` becomes a quoted HTML attribute.
 */

/** Stands for a value that only the running program knows. */
export const EXPRESSION = "\uE000";
/** Stands for `{...props}` in a tag. */
export const SPREAD = "_";

const FENCE = /^[ \t>]*(`{3,}|~{3,})/;

export function maskMdx(source: string): string {
  let out = "";
  let fence: string | null = null;
  let blank = true;
  let i = 0;
  while (i < source.length) {
    const atLineStart = i === 0 || source[i - 1] === "\n";
    if (atLineStart) {
      const end = lineEnd(source, i);
      const line = source.slice(i, end);
      const mark = FENCE.exec(line)?.[1];
      if (fence !== null || mark) {
        if (fence === null) fence = mark!;
        else if (mark?.startsWith(fence) && line.trim().endsWith(mark)) fence = null;
        out += line;
        i = end;
        blank = false;
        continue;
      }
      if (blank && /^(?:import|export)\s/.test(line)) {
        const next = /\n[ \t]*(?:\n|$)/.exec(source.slice(i));
        const stop = next ? i + next.index : source.length;
        out += source.slice(i, stop).replace(/[^\n]/g, " ");
        i = stop;
        continue;
      }
      blank = line.trim() === "";
    }
    const char = source[i]!;
    if (char === "`") {
      const run = /^`+/.exec(source.slice(i))![0];
      const close = source.indexOf(run, i + run.length);
      const end = close < 0 ? i + run.length : close + run.length;
      out += source.slice(i, end);
      i = end;
    } else if (char === "\\") {
      out += source.slice(i, i + 2);
      i += 2;
    } else if (char === "{") {
      const end = closingBrace(source, i);
      out += maskExpression(source.slice(i, end), source[i - 1] === "=");
      i = end;
    } else {
      out += char;
      i++;
    }
  }
  return out;
}

function lineEnd(source: string, from: number): number {
  const at = source.indexOf("\n", from);
  return at < 0 ? source.length : at + 1;
}

function closingBrace(source: string, open: number): number {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    const char = source[i]!;
    if (source.startsWith("/*", i)) {
      const end = source.indexOf("*/", i + 2);
      if (end < 0) return source.length;
      i = end + 1;
    } else if (char === '"' || char === "'" || char === "`") {
      const end = source.indexOf(char, i + 1);
      // An apostrophe in the text of a nested element has no partner on its line.
      if (end > 0 && !source.slice(i, end).includes("\n")) i = end;
    } else if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return i + 1;
  }
  return source.length;
}

function maskExpression(code: string, isAttribute: boolean): string {
  if (isAttribute) {
    const literal = /^\{\s*(?:"[^"]*"|'[^']*')\s*\}$/.test(code);
    return literal
      ? ` ${code.slice(1, -1)} `
      : `"${EXPRESSION.repeat(Math.max(0, code.length - 2))}"`;
  }
  if (/^\{\s*\.\.\./.test(code)) return SPREAD.repeat(code.length);
  return code.replace(/[^\n]/g, " ");
}
