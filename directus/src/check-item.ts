import {
  check,
  findKeyword,
  measureAt,
  SURFACES,
  type Document,
  type Finding,
  type KeywordPlace,
  type RuleId,
  type Surface,
} from "@birchseek/checks";
import { parseHtml } from "@birchseek/checks/html";
import { parseMarkdown } from "@birchseek/checks/markdown";

/** What a person selects for the interface. A field is the key of a field in the collection. */
export interface CheckSettings {
  titleField?: string | null;
  descriptionField?: string | null;
  slugField?: string | null;
  keywordField?: string | null;
  textField?: string | null;
  textFormat?: "auto" | "html" | "markdown" | null;
  titleSuffix?: string | null;
  titleIsHeading?: boolean | null;
}

export interface Width {
  width: number;
  limit: number;
}

export interface Report {
  /** `null` when the item has no text there, and left out when no field is selected. */
  title?: Width | null;
  description?: Width | null;
  keyword: KeywordPlace[];
  findings: Finding[];
}

const TITLE_RULES: RuleId[] = ["title-missing", "title-width"];
const DESCRIPTION_RULES: RuleId[] = ["description-missing", "description-width", "description-short"];

export function checkItem(values: Record<string, unknown>, settings: CheckSettings): Report {
  const text = (field: string | null | undefined) => {
    const value = field ? values[field] : null;
    return typeof value === "string" ? value : "";
  };
  const { titleField, descriptionField, textField, slugField, titleIsHeading } = settings;
  const suffix = settings.titleSuffix ?? "";
  const body = readText(text(textField), settings.textFormat ?? "auto");
  const title = text(titleField).trim();
  const description = text(descriptionField).trim();
  const document: Document = {
    ...body,
    title: title || null,
    description: description || null,
    // Without a text field there is nothing that can have a main heading.
    titleIsHeading: !textField || titleIsHeading !== false,
  };
  const off = [...(titleField ? [] : TITLE_RULES), ...(descriptionField ? [] : DESCRIPTION_RULES)];
  const keyword = text(settings.keywordField).trim();
  return {
    ...(titleField && { title: title ? measure(title + suffix, SURFACES.desktopTitle) : null }),
    ...(descriptionField && {
      description: description ? measure(description, SURFACES.desktopDescription) : null,
    }),
    keyword: keyword
      ? findKeyword(document, keyword, text(slugField)).filter(
          ({ place }) =>
            (place !== "title" || titleField) &&
            (place !== "description" || descriptionField) &&
            ((place !== "opening" && place !== "heading") || textField),
        )
      : [],
    findings: check(document, {
      titleSuffix: suffix,
      rules: Object.fromEntries(off.map((rule) => [rule, "off"])),
    }),
  };
}

/** A rich text editor puts a tag around each paragraph, and a Markdown text seldom starts with one. */
function readText(text: string, format: "auto" | "html" | "markdown"): Document {
  const isHtml = format === "auto" ? /^\s*<[a-z]/i.test(text) : format === "html";
  return isHtml ? parseHtml(text) : parseMarkdown(text);
}

const measure = (text: string, surface: Surface): Width => ({
  width: Math.round(measureAt(surface.size)(text)),
  limit: surface.width,
});
