import { RULES } from "@birchseek/checks";
import type { PostGlobs, PostOptions } from "@birchseek/checks/post";

/** The section of the editor settings. The VS Code extension has the same names. */
export const SECTION = "birchseekSeo";

export interface Settings {
  files: PostGlobs;
  post: PostOptions;
  /** What is wrong in the settings of the user, for a message. */
  mistakes: string[];
}

const SEVERITIES = ["error", "warning", "notice", "off"];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);
const isTrueOrFalse = (value: unknown): value is boolean => typeof value === "boolean";

/** The settings that an editor sends. No settings are `null` in some editors. */
export const asSettings = (value: unknown): Record<string, unknown> => (isObject(value) ? value : {});

/** Reads the settings. A wrong value counts as not set. */
export function readSettings(values: Record<string, unknown>): Settings {
  const mistakes: string[] = [];
  const read = <T>(name: string, is: (value: unknown) => value is T, wanted: string): T | undefined => {
    const value = values[name];
    if (value === undefined || value === null) return undefined;
    if (is(value)) return value;
    mistakes.push(`\`${name}\` must be ${wanted}.`);
    return undefined;
  };
  const rules = Object.entries(read("rules", isObject, "an object") ?? {}).filter(([rule, severity]) => {
    if (!(rule in RULES)) mistakes.push(`There is no rule \`${rule}\`.`);
    else if (isText(severity) && SEVERITIES.includes(severity)) return true;
    else mistakes.push(`The rule \`${rule}\` must be ${SEVERITIES.join(", ")}.`);
    return false;
  });
  const settings: Omit<Settings, "mistakes"> = {
    files: {
      include: read("include", isTexts, "a list of globs"),
      exclude: read("exclude", isTexts, "a list of globs"),
    },
    post: {
      read: {
        titleFields: read("titleFields", isTexts, "a list of names"),
        descriptionFields: read("descriptionFields", isTexts, "a list of names"),
        titleIsHeading: read("titleIsHeading", isTrueOrFalse, "true or false"),
      },
      check: {
        rules: Object.fromEntries(rules),
        titleSuffix: read("titleSuffix", isText, "a text"),
        site: read("site", isText, "a text"),
      },
    },
  };
  return { ...settings, mistakes };
}
