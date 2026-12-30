import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { Severity } from "@birchseek/checks";
import { checkPost, type PostOptions, type Problem } from "@birchseek/checks/post";
import { CodeActionKind, DiagnosticSeverity, type CodeAction, type Diagnostic, type Range } from "vscode-languageserver/node";
import type { TextDocument } from "vscode-languageserver-textdocument";

const RULES = "https://github.com/birchseek/integrations/tree/main/language-server#rules";
const SEVERITY: Record<Severity, DiagnosticSeverity> = {
  error: DiagnosticSeverity.Error,
  warning: DiagnosticSeverity.Warning,
  notice: DiagnosticSeverity.Information,
};

/** The problems of one version of a post. */
export interface Problems {
  version: number;
  found: { diagnostic: Diagnostic; fix?: CodeAction }[];
}

/** The path of a document, or `null` when it is not on this disk. */
export const pathOf = ({ uri }: TextDocument) => (uri.startsWith("file:") ? fileURLToPath(uri) : null);

export const isMdx = ({ languageId, uri }: TextDocument) => languageId.includes("mdx") || /\.mdx$/i.test(uri);

export function findProblems(document: TextDocument, options: PostOptions): Problems {
  const path = pathOf(document);
  const problems = checkPost(
    { source: document.getText(), mdx: isMdx(document), folder: path && dirname(path) },
    options,
  );
  const found = problems.map((problem) => {
    const diagnostic = diagnosticOf(document, problem);
    return { diagnostic, fix: fixOf(document, problem, diagnostic) };
  });
  return { version: document.version, found };
}

function diagnosticOf(document: TextDocument, { at, message, severity, rule }: Problem): Diagnostic {
  return {
    range: at ? rangeOf(document, at) : firstLine(document),
    message,
    severity: SEVERITY[severity],
    source: "BirchSeek SEO",
    code: rule,
    codeDescription: { href: RULES },
  };
}

function fixOf(document: TextDocument, { fix }: Problem, diagnostic: Diagnostic): CodeAction | undefined {
  if (!fix) return undefined;
  const edit = { range: rangeOf(document, fix.at), newText: fix.text };
  return {
    title: fix.title,
    kind: CodeActionKind.QuickFix,
    diagnostics: [diagnostic],
    isPreferred: true,
    edit: { changes: { [document.uri]: [edit] } },
  };
}

const rangeOf = (document: TextDocument, at: { start: number; end: number }): Range => ({
  start: document.positionAt(at.start),
  end: document.positionAt(at.end),
});

function firstLine(document: TextDocument): Range {
  const line = document.getText({ start: { line: 0, character: 0 }, end: { line: 1, character: 0 } });
  return { start: { line: 0, character: 0 }, end: { line: 0, character: line.trimEnd().length } };
}

/** Tells if two ranges have a common place. A cursor at the end of a range is in it. */
export function touch(a: Range, b: Range): boolean {
  const before = (x: Range["start"], y: Range["start"]) =>
    x.line < y.line || (x.line === y.line && x.character < y.character);
  return !before(a.end, b.start) && !before(b.end, a.start);
}
