import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  createProtocolConnection,
  type CodeAction,
  type Diagnostic,
  type PublishDiagnosticsParams,
} from "vscode-languageserver/node";
import { TextDocument } from "vscode-languageserver-textdocument";

const SITE = fileURLToPath(new URL("../../vscode/test/site", import.meta.url));

/** An editor that has the example site open. */
async function editor(t: TestContext, { settings, initial, pulls = true }: { settings?: object; initial?: object; pulls?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), "editor-"));
  cpSync(SITE, root, { recursive: true });
  const child = spawn(process.execPath, [fileURLToPath(new URL("../src/main.ts", import.meta.url)), "--stdio"], {
    stdio: ["pipe", "pipe", "inherit"],
  });
  const connection = createProtocolConnection(child.stdout, child.stdin);
  t.after(async () => {
    rmSync(root, { recursive: true });
    await connection.sendRequest("shutdown");
    const ended = once(child, "exit");
    await connection.sendNotification("exit");
    assert.deepEqual(await ended, [0, null]);
    connection.dispose();
  });

  let current = settings;
  const messages: string[] = [];
  const registered: string[] = [];
  const reports: PublishDiagnosticsParams[] = [];
  let told = () => {};
  connection.onNotification("textDocument/publishDiagnostics", (report: PublishDiagnosticsParams) => {
    reports.push(report);
    told();
  });
  connection.onNotification("window/showMessage", ({ message }: { message: string }) => messages.push(message));
  connection.onRequest("workspace/configuration", ({ items }: { items: { section: string }[] }) => {
    assert.deepEqual(items.map(({ section }) => section), ["birchseekSeo"]);
    return [current ?? null];
  });
  connection.onRequest("client/registerCapability", ({ registrations }: { registrations: { method: string }[] }) => {
    registered.push(...registrations.map(({ method }) => method));
  });
  connection.listen();
  const dynamicRegistration = true;
  await connection.sendRequest("initialize", {
    processId: process.pid,
    rootUri: pathToFileURL(root).href,
    capabilities: { workspace: { configuration: pulls, didChangeConfiguration: { dynamicRegistration }, didChangeWatchedFiles: { dynamicRegistration } } },
    initializationOptions: initial,
  });
  await connection.sendNotification("initialized", {});

  return {
    root,
    messages,
    registered,
    /** The next report for a file, or `null` when none comes. */
    async report(): Promise<Diagnostic[] | null> {
      const next = reports.shift();
      if (next) return next.diagnostics;
      await Promise.race([new Promise<void>((resolve) => (told = resolve)), new Promise((resolve) => setTimeout(resolve, 1500))]);
      return reports.shift()?.diagnostics ?? null;
    },
    async change(settings: object) {
      current = settings;
      await connection.sendNotification("workspace/didChangeConfiguration", { settings: pulls ? null : { birchseekSeo: settings } });
    },
    async open(path: string, languageId = "markdown") {
      const uri = pathToFileURL(join(root, path)).href;
      let document = TextDocument.create(uri, languageId, 1, readFileSync(join(root, path), "utf8"));
      const textDocument = { uri };
      await connection.sendNotification("textDocument/didOpen", {
        textDocument: { uri, languageId, version: 1, text: document.getText() },
      });
      return {
        text: () => document.getText(),
        async edit(changes: { range: Diagnostic["range"]; text: string }[]) {
          document = TextDocument.update(document, changes, document.version + 1);
          await connection.sendNotification("textDocument/didChange", {
            textDocument: { uri, version: document.version },
            contentChanges: changes,
          });
        },
        fixes: (range: Diagnostic["range"], only?: string[]): Promise<CodeAction[]> =>
          connection.sendRequest("textDocument/codeAction", { textDocument, range, context: { diagnostics: [], only } }),
        checkFile: () =>
          connection.sendRequest("workspace/executeCommand", { command: "birchseekSeo.checkFile", arguments: [uri] }),
        save: () => connection.sendNotification("textDocument/didSave", { textDocument }),
        close: () => connection.sendNotification("textDocument/didClose", { textDocument }),
      };
    },
  };
}

const rules = (diagnostics: Diagnostic[] | null) => diagnostics?.map(({ code }) => code).sort();
const FOUND = ["description-short", "figure-source", "heading-order", "image-alt", "link-broken", "title-width"];

test("problems and quick fixes", async (t) => {
  const { open, report, registered, messages } = await editor(t);
  const post = await open("content/blog/desk-height.md");
  let diagnostics = await report();
  assert.deepEqual(rules(diagnostics), FOUND);
  assert.deepEqual(registered.sort(), ["workspace/didChangeConfiguration", "workspace/didChangeWatchedFiles"]);
  const heading = diagnostics!.find(({ code }) => code === "heading-order")!;
  assert.deepEqual(heading, {
    range: { start: { line: 10, character: 0 }, end: { line: 10, character: 31 } },
    message: '"What most people get wrong" is an h4 after an h1. Use an h2.',
    severity: 2,
    source: "BirchSeek SEO",
    code: "heading-order",
    codeDescription: { href: "https://github.com/birchseek/integrations/tree/main/language-server#rules" },
  });

  for (const [rule, title] of [["heading-order", "Make it an h2"], ["link-broken", 'Change to "./standing-desks.mdx"']]) {
    const { range } = diagnostics!.find(({ code }) => code === rule)!;
    const [fix, another] = await post.fixes({ start: range.end, end: range.end });
    assert.equal(fix?.title, title);
    assert.equal(another, undefined);
    assert.deepEqual(await post.fixes(range, ["refactor"]), []);
    await post.edit(Object.values(fix!.edit!.changes!)[0]!.map(({ range, newText }) => ({ range, text: newText })));
    assert.deepEqual(await post.fixes(range), [], "no fix for an old place");
    diagnostics = await report();
    assert.ok(!rules(diagnostics)!.includes(rule!), rule);
  }
  assert.match(post.text(), /\n## What most[^]*\]\(\.\/standing-desks\.mdx\)/);
  await post.close();
  assert.deepEqual(await report(), []);
  assert.deepEqual(messages, []);
});

test("MDX", async (t) => {
  const { open, report } = await editor(t);
  await open("content/blog/standing-desks.mdx", "mdx");
  assert.deepEqual(rules(await report()), ["image-alt"]);
});

test("a file that is no post is checked on request", async (t) => {
  const { open, report } = await editor(t);
  await open("content/README.md");
  const notes = await open("docs/notes.md");
  assert.equal(await report(), null);
  await notes.checkFile();
  assert.ok(rules(await report())!.includes("heading-order"));
});

test("a saved file finds a new link target", async (t) => {
  const { open, report, root } = await editor(t);
  const post = await open("content/blog/desk-height.md");
  assert.ok(rules(await report())!.includes("link-broken"));
  writeFileSync(join(root, "content/blog/standing-desks.md"), "");
  await post.save();
  assert.ok(!rules(await report())!.includes("link-broken"));
});

for (const pulls of [true, false]) {
  test(`settings, ${pulls ? "asked for" : "sent"} by the editor`, async (t) => {
    const initial = { include: ["**/docs/**"], rules: { "title-missing": "off" } };
    const { open, report, change, messages } = await editor(t, { initial, pulls });
    await open("docs/notes.md");
    assert.deepEqual(rules(await report()), ["description-missing", "heading-order"]);
    await change({ rules: { "heading-order": "off", "title-missing": "notice", "title-wide": "off" }, site: 4 });
    const diagnostics = await report();
    assert.deepEqual(rules(diagnostics), ["description-missing"]);
    assert.deepEqual(messages, [
      "BirchSeek SEO settings: There is no rule `title-wide`.",
      "BirchSeek SEO settings: `site` must be a text.",
    ]);
    await change({ include: ["**/blog/**"] });
    assert.deepEqual(await report(), []);
  });
}
