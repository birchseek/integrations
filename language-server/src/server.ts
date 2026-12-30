import { isPost } from "@birchseek/checks/post";
import {
  CodeActionKind,
  DidChangeConfigurationNotification,
  DidChangeWatchedFilesNotification,
  MessageType,
  ShowMessageNotification,
  TextDocuments,
  TextDocumentSyncKind,
  WatchKind,
  type ClientCapabilities,
  type Connection,
} from "vscode-languageserver/node";
import { TextDocument } from "vscode-languageserver-textdocument";

import { findProblems, pathOf, touch, type Problems } from "./problems.ts";
import { asSettings, readSettings, SECTION, type Settings } from "./settings.ts";

/** Checks a file that the settings leave out. The argument is the URI of the file. */
const CHECK_FILE = "birchseekSeo.checkFile";
/** The check waits for this pause in the typing, ms. */
const PAUSE = 300;
/** Posts link to files of these types. */
const LINKED = "**/*.{md,mdx,markdown,png,jpg,jpeg,gif,svg,webp,avif,pdf}";
/** Neovim has `markdown.mdx` for MDX in some setups. */
const LANGUAGE = /^(?:markdown|mdx|markdown\.mdx)$/;

interface OpenFile {
  timer?: NodeJS.Timeout;
  /** The settings leave the file out, and a person asked to check it. */
  asked: boolean;
  problems?: Problems;
}

export function serve(connection: Connection, version: string): void {
  const documents = new TextDocuments(TextDocument);
  const files = new Map<string, OpenFile>();
  let client: ClientCapabilities = {};
  /** The settings that the editor sent at the start, and the ones that it sent with a change. */
  let first: Record<string, unknown> = {};
  let changed: Record<string, unknown> = {};
  const told = new Set<string>();

  const settingsOf = async (uri: string): Promise<Settings> => {
    const asked = client.workspace?.configuration
      ? asSettings(await connection.workspace.getConfiguration({ scopeUri: uri, section: SECTION }))
      : {};
    const settings = readSettings({ ...first, ...changed, ...asked });
    for (const mistake of settings.mistakes.filter((text) => !told.has(text))) {
      told.add(mistake);
      const message = `BirchSeek SEO settings: ${mistake}`;
      await connection.sendNotification(ShowMessageNotification.type, { type: MessageType.Warning, message });
    }
    return settings;
  };

  const check = async (uri: string) => {
    const settings = await settingsOf(uri);
    // The file can be closed or changed while the editor sends the settings.
    const document = documents.get(uri);
    const file = files.get(uri);
    if (!document || !file || !LANGUAGE.test(document.languageId)) return;
    const counts = file.asked || isPost(pathOf(document) ?? decodeURIComponent(uri), settings.files);
    const before = file.problems;
    file.problems = counts ? findProblems(document, settings.post) : undefined;
    if (!before && !file.problems) return;
    const diagnostics = file.problems?.found.map(({ diagnostic }) => diagnostic) ?? [];
    await connection.sendDiagnostics({ uri, version: document.version, diagnostics });
  };

  /** An editor can refuse a request, and the server must go on. */
  const logErrors = (work: Promise<unknown>) => {
    work.catch((error: unknown) => connection.console.error(String(error)));
  };
  const schedule = (uri: string, pause: number) => {
    const file = files.get(uri);
    if (!file) return;
    clearTimeout(file.timer);
    file.timer = setTimeout(() => logErrors(check(uri)), pause);
  };
  const checkAll = () => files.forEach((_, uri) => schedule(uri, 0));

  connection.onInitialize(({ capabilities, initializationOptions }) => {
    client = capabilities;
    first = asSettings(initializationOptions);
    // Helix sends the same object here and as the settings.
    first = { ...first, ...asSettings(first[SECTION]) };
    return {
      serverInfo: { name: "birchseek-language-server", version },
      capabilities: {
        textDocumentSync: { openClose: true, change: TextDocumentSyncKind.Incremental, save: true },
        codeActionProvider: { codeActionKinds: [CodeActionKind.QuickFix] },
        executeCommandProvider: { commands: [CHECK_FILE] },
      },
    };
  });

  connection.onInitialized(() => {
    const { didChangeConfiguration, didChangeWatchedFiles } = client.workspace ?? {};
    if (didChangeConfiguration?.dynamicRegistration) {
      logErrors(connection.client.register(DidChangeConfigurationNotification.type, { section: SECTION }));
    }
    // A new, renamed or deleted file can correct or break a link.
    if (didChangeWatchedFiles?.dynamicRegistration) {
      const watchers = [{ globPattern: LINKED, kind: WatchKind.Create | WatchKind.Delete }];
      logErrors(connection.client.register(DidChangeWatchedFilesNotification.type, { watchers }));
    }
  });

  connection.onDidChangeConfiguration(({ settings }) => {
    changed = asSettings(asSettings(settings)[SECTION]);
    checkAll();
  });
  connection.onDidChangeWatchedFiles(checkAll);

  connection.onExecuteCommand(({ command, arguments: [uri] = [] }) => {
    const file = files.get(String(uri));
    if (command !== CHECK_FILE || !file) return;
    file.asked = true;
    schedule(String(uri), 0);
  });

  connection.onCodeAction(({ textDocument: { uri }, range, context }) => {
    const problems = files.get(uri)?.problems;
    // After an edit the places are old until the next check.
    if (!problems || problems.version !== documents.get(uri)?.version) return [];
    if (context.only && !context.only.some((kind) => kind === "" || kind === CodeActionKind.QuickFix)) return [];
    return problems.found.flatMap(({ diagnostic, fix }) => (fix && touch(diagnostic.range, range) ? [fix] : []));
  });

  // The library reports a new file as opened and then as changed.
  documents.onDidOpen(({ document: { uri } }) => files.set(uri, { asked: false }));
  documents.onDidChangeContent(({ document: { uri } }) => schedule(uri, files.get(uri)?.timer ? PAUSE : 0));
  // An editor that watches no files gets the state of the links with each save.
  documents.onDidSave(({ document: { uri } }) => schedule(uri, 0));
  documents.onDidClose(({ document: { uri } }) => {
    const file = files.get(uri);
    clearTimeout(file?.timer);
    files.delete(uri);
    if (file?.problems) logErrors(connection.sendDiagnostics({ uri, diagnostics: [] }));
  });

  documents.listen(connection);
  connection.listen();
}
