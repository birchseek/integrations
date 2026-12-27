import * as vscode from "vscode";

import { Problems } from "./problems.ts";
import { isPost, SECTION } from "./settings.ts";

const LANGUAGES = ["markdown", "mdx"];
/** The check waits for this pause in the typing, ms. */
const PAUSE = 300;

export function activate(context: vscode.ExtensionContext) {
  const problems = new Problems();
  const status = vscode.window.createStatusBarItem("birchseekSeo.count", vscode.StatusBarAlignment.Right, 100);
  status.name = "BirchSeek SEO Check";
  status.command = "workbench.actions.view.problems";
  /** Files that the settings leave out and a person asked to check. */
  const asked = new Set<string>();
  const waiting = new Map<string, NodeJS.Timeout>();

  const showCount = () => {
    const uri = vscode.window.activeTextEditor?.document.uri;
    const count = uri && problems.count(uri);
    if (count === undefined) return status.hide();
    status.text = count === 0 ? "$(check) SEO" : `$(warning) SEO ${count}`;
    status.tooltip = count === 0 ? "No SEO problems in this post" : `${count} SEO ${count === 1 ? "problem" : "problems"} in this post`;
    status.accessibilityInformation = { label: status.tooltip };
    status.show();
  };

  const check = (document: vscode.TextDocument) => {
    const key = document.uri.toString();
    clearTimeout(waiting.get(key));
    waiting.delete(key);
    if (!LANGUAGES.includes(document.languageId) || document.isClosed) return;
    if (asked.has(key) || isPost(document)) problems.update(document);
    else problems.remove(document.uri);
    showCount();
  };
  const checkAll = () => vscode.workspace.textDocuments.forEach(check);

  context.subscriptions.push(
    problems,
    status,
    { dispose: () => waiting.forEach((timer) => clearTimeout(timer)) },
    vscode.languages.registerCodeActionsProvider(LANGUAGES, problems, {
      providedCodeActionKinds: [vscode.CodeActionKind.QuickFix],
    }),
    vscode.commands.registerCommand("birchseekSeo.checkFile", () => {
      const document = vscode.window.activeTextEditor?.document;
      if (!document) return;
      asked.add(document.uri.toString());
      check(document);
    }),
    vscode.window.onDidChangeActiveTextEditor(showCount),
    vscode.workspace.onDidOpenTextDocument(check),
    vscode.workspace.onDidChangeTextDocument(({ document }) => {
      const key = document.uri.toString();
      clearTimeout(waiting.get(key));
      waiting.set(key, setTimeout(check, PAUSE, document));
    }),
    vscode.workspace.onDidCloseTextDocument(({ uri }) => {
      const key = uri.toString();
      clearTimeout(waiting.get(key));
      waiting.delete(key);
      asked.delete(key);
      problems.remove(uri);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(SECTION)) checkAll();
    }),
    // A new, renamed or deleted file can correct or break a link.
    vscode.workspace.onDidCreateFiles(checkAll),
    vscode.workspace.onDidRenameFiles(checkAll),
    vscode.workspace.onDidDeleteFiles(checkAll),
  );
  checkAll();
}
