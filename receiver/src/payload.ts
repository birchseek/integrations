/** The body of an `article.published` event. BirchSeek adds fields without notice. */
export interface ArticleEvent {
  event: "article.published";
  /** A sample event. Nothing may be stored for it. */
  test?: boolean;
  article: Article;
  site: { id: string; url: string } | null;
}

export interface Article {
  /** The key of the article. A later delivery with the same id is an update. */
  id: string;
  title: string;
  slug: string;
  tags: string[];
  /** `YYYY-MM-DD`. */
  publish_date: string;
  /** `YYYY-MM-DD`. Only on an update. */
  updated_date?: string;
  /** The full time of the first publish, ISO 8601 in UTC. */
  published_at?: string | null;
  excerpt?: string | null;
  keyword?: string | null;
  locale?: string | null;
  author?: string;
  /** The body, with its sources. */
  markdown: string;
  /** The same body as HTML. */
  html: string;
  meta: { title: string; description: string | null };
  frontmatter: Record<string, unknown>;
  citations: Citation[];
  faq: { question: string; answer: string }[];
  /** The body never contains it. */
  featured_image?: ArticleImage | null;
  /** The images that are in the body. */
  images?: ArticleImage[];
  video?: ArticleVideo | null;
  /** The JSON-LD graph. Print it with `jsonLd`. */
  schema?: Record<string, unknown>;
}

export interface Citation {
  claim_text: string;
  claim_type?: string;
  source_url: string;
  source_title?: string | null;
  /** The excerpt that the writer gave. It is on the page only when the method is `substring`. */
  source_quote?: string | null;
  verification_status: string;
  verification_method?: string;
}

export interface ArticleImage {
  slot: number;
  url: string;
  alt: string;
  mime: string;
  width: number;
  height: number;
  sha256: string;
  anchor_heading?: string | null;
}

export interface ArticleVideo {
  video_id: string;
  title: string;
  url: string;
  embed_url: string;
  anchor_heading?: string;
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Checks the fields that a receiver cannot do without. */
export function isArticleEvent(body: unknown): body is ArticleEvent {
  if (!isObject(body) || body.event !== "article.published" || !isObject(body.article)) return false;
  const { article } = body;
  return (
    ["id", "title", "slug"].every((key) => typeof article[key] === "string" && article[key] !== "") &&
    ["markdown", "html", "publish_date"].every((key) => typeof article[key] === "string") &&
    isObject(article.meta) &&
    isObject(article.frontmatter) &&
    ["tags", "citations", "faq"].every((key) => Array.isArray(article[key]))
  );
}

/** The structured data as text for a `<script type="application/ld+json">` element. */
export function jsonLd(article: Pick<Article, "schema">): string | null {
  return article.schema ? JSON.stringify(article.schema).replace(/</g, "\\u003c") : null;
}
