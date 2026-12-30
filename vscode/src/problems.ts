import { dirname } from "node:path";
import type { Severity } from "@birchseek/checks";
import { checkPost, type Fix, type Problem } from "@birchseek/checks/post";
import * as vscode from "vscode";

import { postOptions } from "./settings.ts";

const RULES = "https://github.com/birchseek/integrations/tree/main/vscode#rules";
const SEVERITY: Record<Severity, vscode.DiagnosticSeverity> = {
  error: vscode.DiagnosticSeverity.Error,
  warning: vscode.DiagnosticSeverity.Warning,
  notice: vscode.DiagnosticSeverity.Information,
};

interface Shown {
  /** The version of the text that the places belong to. */
  version: number;
  problems: { diagnostic: vscode.Diagnostic; fix?: Fix }[];
}

/** The problems of the open posts, in the Problems panel and as quick fixes. */
export class Problems implements vscode.CodeActionProvider, vscode.Disposable {
  private readonly collection = vscode.languages.createDiagnosticCollection("birchseek-seo");
  private readonly shown = new Map<string, Shown>();

  update(document: vscode.TextDocument) {
    const problems = checkPost(
      {
        source: document.getText(),
        mdx: isMdx(document),
        folder: document.uri.scheme === "file" ? dirname(document.uri.fsPath) : null,
      },
      postOptions(document),
    );
    const shown = problems.map((problem) => ({ diagnostic: diagnostic(document, problem), fix: problem.fix }));
    this.shown.set(document.uri.toString(), { version: document.version, problems: shown });
    this.collection.set(document.uri, shown.map((problem) => problem.diagnostic));
  }

  remove(uri: vscode.Uri) {
    this.shown.delete(uri.toString());
    this.collection.delete(uri);
  }

  /** `undefined` when the file is not checked. */
  count(uri: vscode.Uri): number | undefined {
    return this.shown.get(uri.toString())?.problems.length;
  }

  provideCodeActions(document: vscode.TextDocument, range: vscode.Range): vscode.CodeAction[] {
    const shown = this.shown.get(document.uri.toString());
    // After an edit the places are old until the next check.
    if (shown?.version !== document.version) return [];
    return shown.problems.flatMap(({ diagnostic, fix }) => {
      if (!fix || !diagnostic.range.intersection(range)) return [];
      const action = new vscode.CodeAction(fix.title, vscode.CodeActionKind.QuickFix);
      action.edit = new vscode.WorkspaceEdit();
      action.edit.replace(document.uri, rangeOf(document, fix.at), fix.text);
      action.diagnostics = [diagnostic];
      action.isPreferred = true;
      return [action];
    });
  }

  dispose() {
    this.collection.dispose();
  }
}

function diagnostic(document: vscode.TextDocument, { at, message, severity, rule }: Problem) {
  const range = at ? rangeOf(document, at) : document.lineAt(0).range;
  const shown = new vscode.Diagnostic(range, message, SEVERITY[severity]);
  shown.source = "BirchSeek SEO";
  shown.code = { value: rule, target: vscode.Uri.parse(RULES) };
  return shown;
}

const isMdx = (document: vscode.TextDocument) =>
  document.languageId === "mdx" || document.uri.path.toLowerCase().endsWith(".mdx");

const rangeOf = (document: vscode.TextDocument, at: { start: number; end: number }) =>
  new vscode.Range(document.positionAt(at.start), document.positionAt(at.end));
