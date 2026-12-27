import { withoutHeading, type Article, type Stored } from "@birchseek/receiver";
import { copyImages } from "@birchseek/receiver/images";
import { parse, stringify } from "yaml";

/** The frontmatter fields of a post. `false` leaves a field out. */
const FIELDS = {
  title: "title",
  description: "description",
  date: "pubDate",
  updated: "updatedDate",
  image: "heroImage",
  imageAlt: "heroImageAlt",
  author: "author",
  tags: "tags",
  metaTitle: "metaTitle",
  schema: "schema",
};

export interface PostOptions {
  /** The folder of the content collection. The default is `src/content/blog`. */
  folder: string;
  format: "md" | "mdx";
  /** Publishes a new post at once. The default writes `draft: true`. */
  publish: boolean;
  /** Other names for the frontmatter fields. `false` leaves a field out. */
  fields: Partial<Record<keyof typeof FIELDS, string | false>>;
}

export interface PostImage {
  /** The path from the root of the project. */
  path: string;
  bytes: Uint8Array;
}

/** An article as files of the project. */
export interface Post {
  article: Article;
  /** The path for a new post, from the root of the project. */
  path: string;
  /**
   * The text of the file and its images. Give the text of the present file on an update: fields that
   * a person changed stay as they are.
   */
  render: (previous?: string) => Promise<{ content: string; images: PostImage[]; draft: boolean }>;
}

/** Stores a post and says where it is. */
export type ArticleHandler = (post: Post) => Stored | Promise<Stored>;

/** The frontmatter field that has the id of the article. */
export const ID_FIELD = "birchseekId";

export function createPost(article: Article, options: PostOptions): Post {
  const slug = article.slug.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "") || article.id;
  return {
    article,
    path: `${options.folder}/${slug}.${options.format}`,
    render: (previous) => render(article, options, previous),
  };
}

async function render(source: Article, options: PostOptions, previous: string | undefined) {
  const images: PostImage[] = [];
  const article = await copyImages(withoutHeading(source), async (image) => {
    const file = await image.load();
    if (!file) return null;
    const name = `${image.key}.${file.extension}`;
    images.push({ path: `${options.folder}/images/${name}`, bytes: file.bytes });
    return `./images/${name}`;
  });

  const before = previous === undefined ? {} : readFrontmatter(previous);
  const fresh: Partial<Record<keyof typeof FIELDS, unknown>> = {
    title: article.title,
    description: article.meta.description ?? article.excerpt ?? "",
    updated: date(article.updated_date),
    image: article.featured_image?.url,
    imageAlt: article.featured_image?.alt,
    metaTitle: article.meta.title,
    schema: article.schema,
  };
  // A person can change these, so an update leaves them as they are.
  const first = {
    date: date(article.publish_date),
    author: article.author,
    tags: article.tags,
  };
  const frontmatter: Record<string, unknown> = { ...before };
  const set = (key: string, value: unknown) => {
    const field = options.fields[key as keyof typeof FIELDS] ?? FIELDS[key as keyof typeof FIELDS];
    if (field === false) return;
    if (value === undefined) delete frontmatter[field];
    else frontmatter[field] = value;
  };
  for (const [key, value] of Object.entries(fresh)) set(key, value);
  if (previous === undefined) {
    for (const [key, value] of Object.entries(first)) set(key, value);
    if (!options.publish) frontmatter.draft = true;
  }
  frontmatter[ID_FIELD] = article.id;

  const body = options.format === "mdx" ? toMdx(article.markdown) : article.markdown;
  return {
    content: `---\n${stringify(frontmatter, { lineWidth: 0 })}---\n\n${body.trim()}\n`,
    images,
    draft: frontmatter.draft === true,
  };
}

/** YAML writes a `Date` without quotes, which `z.date()` in a content schema needs. */
const date = (day: string | undefined) => (day ? new Date(`${day}T00:00:00Z`) : undefined);

export function readFrontmatter(source: string): Record<string, unknown> {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
  const value: unknown = match && parse(match[1]!);
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

/** Braces and angle brackets outside code are syntax in MDX. */
function toMdx(markdown: string): string {
  return markdown
    .split(/(^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\2[ \t]*$|`[^`\n]+`)/m)
    .filter((_, index) => index % 3 !== 2)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part
            .replace(/<(https?:\/\/[^\s<>]+)>/g, "[$1]($1)")
            .replace(/[{}]/g, "\\$&")
            .replace(/<(?!\/?[a-z][\w-]*(?:[\s/>]))/gi, "\\<"),
    )
    .join("");
}
