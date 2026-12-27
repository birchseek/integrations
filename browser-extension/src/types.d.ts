export type Level = "problem" | "advice";

/** One sentence: what is wrong and how to correct it. */
export interface Finding {
  id: string;
  level: Level;
  text: string;
  /** The parts of the page it is about. */
  items?: string[];
  /** Lines to paste. */
  code?: string;
}

/** An answer to a request made from the page, without cookies. */
export interface Answer {
  status: number;
  /** After redirects. */
  url: string;
  robotsTag: string;
  text: string;
}

/** What the injected function gives back. */
export interface Capture {
  url: string;
  contentType: string;
  /** The page as it is now, open shadow roots included. */
  html: string;
  /** Null: no answer, or another site answered. */
  sent: Answer | null;
  robots: Answer | null;
  llms: Answer | null;
}

export interface Heading {
  level: number;
  text: string;
}

export interface Image {
  src: string;
  /** Null: the attribute is missing. */
  alt: string | null;
  /** Hidden from screen readers, so it needs no alt text. */
  hidden: boolean;
}

export interface Link {
  url: string;
  text: string;
  internal: boolean;
  /** Hidden from screen readers. */
  hidden: boolean;
  nofollow: boolean;
}

export interface JsonLd {
  types: string[];
  hasContext: boolean;
  /** What the parser said. */
  error: string | null;
  start: string;
}

export interface Alternate {
  lang: string;
  /** As written. */
  href: string;
  /** Null: not an address. */
  url: string | null;
}

/** The facts of one HTML document. */
export interface PageDocument {
  titles: string[];
  descriptions: string[];
  /** Resolved against the page. */
  canonicals: string[];
  robots: string[];
  lang: string;
  viewport: string;
  headings: Heading[];
  images: Image[];
  links: Link[];
  /** First value of each `og:`, `article:` and `twitter:` tag. */
  tags: Record<string, string>;
  jsonLd: JsonLd[];
  alternates: Alternate[];
  words: number;
  /** The visible text, one entry for each text node. */
  texts: string[];
}

export interface Rule {
  allow: boolean;
  path: string;
  line: number;
}

export interface Crawler {
  token: string;
  product: string;
  role: "search" | "user" | "training";
  /** The name of the assistant that people ask, for the four large ones. */
  assistant?: string;
  mayIgnore?: true;
  fallsBackTo?: string;
}

export interface CrawlerAccess {
  crawler: Crawler;
  /** The rule that keeps it out. */
  blockedBy: Rule | null;
}

export type RobotsState =
  | { kind: "present" }
  | { kind: "missing" }
  | { kind: "error"; status: number }
  | { kind: "unread" };

/** The HTML as the server sends it, when it is the same page. */
export type Sent =
  | { kind: "read"; document: PageDocument; missingTexts: string[] }
  | { kind: "error"; status: number }
  | { kind: "elsewhere"; url: string }
  | { kind: "unread" };

export interface Facts {
  url: URL;
  page: PageDocument;
  sent: Sent;
  robotsHeader: string;
  robots: RobotsState;
  googleBlockedBy: Rule | null;
  crawlers: CrawlerAccess[];
  hasLlms: boolean | null;
  fits: { title: Fit; phoneTitle: Fit; description: Fit; phoneDescription: Fit };
}

export interface Fit {
  /** Pixels. */
  width: number;
  /** What a reader sees, with dots when it is cut. */
  shown: string;
  cut: boolean;
}

export type Measure = (text: string, font: string) => number;

/** The answers to the link check. */
export interface LinkAnswer {
  url: string;
  /** Null: no answer that the page may read. */
  status: number | null;
}
