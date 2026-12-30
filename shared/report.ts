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

export type Body = Pick<Document, "headings" | "images" | "links" | "blocks" | "anchors">;

/** An entry of a CMS. Leave out a part that has no field. `null` is a field that is empty. */
export interface Entry {
  title?: string | null;
  description?: string | null;
  slug?: string | null;
  keyword?: string | null;
  body?: Body | null;
}

export interface ReportOptions {
  /** Text that the site adds to each title, for example ` | Acme`. It counts toward the width. */
  titleSuffix?: string;
  /** The page shows the title as its h1. The default is `true`. */
  titleIsHeading?: boolean;
}

export interface Report {
  findings: Finding[];
  facts: { label: string; value: string }[];
}

const TITLE_RULES: RuleId[] = ["title-missing", "title-width"];
const DESCRIPTION_RULES: RuleId[] = ["description-missing", "description-width", "description-short"];
const PLACES: Record<KeywordPlace["place"], string> = {
  title: "title",
  description: "description",
  address: "slug",
  opening: "first paragraph",
  heading: "a heading",
};

export const emptyBody = (): Body => ({ headings: [], images: [], links: [], blocks: [] });

export function reportOn(entry: Entry, { titleSuffix = "", titleIsHeading = true }: ReportOptions = {}): Report {
  const title = entry.title?.trim();
  const description = entry.description?.trim();
  const keyword = entry.keyword?.trim();
  const document: Document = {
    ...(entry.body ?? emptyBody()),
    title: title || null,
    description: description || null,
    // An entry with no text field has nothing that can hold a main heading.
    titleIsHeading: entry.body === undefined || titleIsHeading,
  };
  const off = [
    ...(entry.title === undefined ? TITLE_RULES : []),
    ...(entry.description === undefined ? DESCRIPTION_RULES : []),
  ];
  const known: Record<KeywordPlace["place"], boolean> = {
    title: entry.title !== undefined,
    description: entry.description !== undefined,
    address: true,
    opening: entry.body !== undefined,
    heading: entry.body !== undefined,
  };
  return {
    findings: check(document, { titleSuffix, rules: Object.fromEntries(off.map((rule) => [rule, "off"])) }),
    facts: [
      ...(known.title ? [width("Title width", title && title + titleSuffix, SURFACES.desktopTitle)] : []),
      ...(known.description ? [width("Description width", description, SURFACES.desktopDescription)] : []),
      ...(keyword ? findKeyword(document, keyword, entry.slug) : [])
        .filter(({ place }) => known[place])
        .map(({ place, found }) => ({ label: `Keyword: ${PLACES[place]}`, value: found ? "Found" : "Not found" })),
    ],
  };
}

const width = (label: string, text: string | undefined, { size, width }: Surface) => ({
  label,
  value: text ? `${Math.round(measureAt(size)(text))} of ${width} pixels` : "None",
});

/** Reads a text field. An HTML editor puts a tag around each paragraph, and Markdown seldom starts with one. */
export function readText(text: string): Body {
  return /^\s*<[a-z]/i.test(text) ? parseHtml(text) : parseMarkdown(text);
}
