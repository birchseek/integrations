import type { PostOptions } from "@birchseek/checks/post";
import * as vscode from "vscode";

export const SECTION = "birchseekSeo";

const read = (document: vscode.TextDocument) => vscode.workspace.getConfiguration(SECTION, document);

/** Whether the settings name this file as a post. */
export function isPost(document: vscode.TextDocument): boolean {
  const settings = read(document);
  const matches = (name: string) =>
    settings.get<string[]>(name, []).some((pattern) => vscode.languages.match({ pattern }, document) > 0);
  return matches("include") && !matches("exclude");
}

export function postOptions(document: vscode.TextDocument): PostOptions {
  const settings = read(document);
  return {
    read: {
      titleFields: settings.get<string[]>("titleFields"),
      descriptionFields: settings.get<string[]>("descriptionFields"),
      titleIsHeading: settings.get<boolean | null>("titleIsHeading") ?? undefined,
    },
    check: {
      rules: settings.get<PostOptions["check"]["rules"]>("rules"),
      titleSuffix: settings.get<string>("titleSuffix"),
      site: settings.get<string>("site"),
    },
  };
}
