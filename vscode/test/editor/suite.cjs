const assert = require("node:assert/strict");
const vscode = require("vscode");

const root = vscode.workspace.workspaceFolders[0].uri;
const rules = (uri) => vscode.languages.getDiagnostics(uri).filter((d) => d.source === "BirchSeek SEO").map((d) => d.code.value);

async function until(what, read) {
  for (const end = Date.now() + 10_000; Date.now() < end; await new Promise((r) => setTimeout(r, 50))) {
    if (await read()) return;
  }
  throw new Error(`Not in time: ${what}`);
}
async function open(path) {
  const document = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, path));
  return vscode.window.showTextDocument(document);
}

exports.run = async () => {
  console.log(`VS Code ${vscode.version}`);
  const editor = await open("content/blog/desk-height.md");
  const { document } = editor;
  const expected = ["title-width", "description-short", "heading-order", "link-broken", "figure-source", "image-alt"];
  await until("the first check", () => rules(document.uri).length > 0);
  assert.deepEqual(rules(document.uri).sort(), expected.sort());

  const find = (rule) => vscode.languages.getDiagnostics(document.uri).find((d) => d.code.value === rule);
  assert.equal(document.getText(find("heading-order").range), "#### What most people get wrong");
  assert.match(document.getText(find("figure-source").range), /^About 40% of desks .* uses them\.$/);

  for (const [rule, title] of [["heading-order", "Make it an h2"], ["link-broken", 'Change to "./standing-desks.mdx"']]) {
    let action;
    await until(`the quick fix of ${rule}`, async () => {
      const actions = await vscode.commands.executeCommand("vscode.executeCodeActionProvider", document.uri, find(rule).range);
      action = actions.find((a) => a.title === title);
      return action;
    });
    await vscode.workspace.applyEdit(action.edit);
    await until(`the fix of ${rule}`, () => !rules(document.uri).includes(rule));
  }
  assert.match(document.getText(), /\n## What most/);
  assert.match(document.getText(), /\]\(\.\/standing-desks\.mdx\)/);

  const mdx = await open("content/blog/standing-desks.mdx");
  await until("the MDX check", () => rules(mdx.document.uri).includes("image-alt"));
  assert.equal(mdx.document.languageId, "mdx");

  for (const path of ["content/README.md", "docs/notes.md"]) {
    const other = await open(path);
    await new Promise((resolve) => setTimeout(resolve, 600));
    assert.deepEqual(rules(other.document.uri), [], path);
  }
  await vscode.commands.executeCommand("birchseekSeo.checkFile");
  const notes = vscode.window.activeTextEditor.document.uri;
  await until("the check on request", () => rules(notes).includes("heading-order"));

  const settings = vscode.workspace.getConfiguration("birchseekSeo");
  await settings.update("rules", { "heading-order": "off" }, vscode.ConfigurationTarget.Global);
  await until("the changed setting", () => !rules(notes).includes("heading-order"));
  await vscode.commands.executeCommand("workbench.action.revertAndCloseActiveEditor");
  console.log("All editor checks passed");
};
