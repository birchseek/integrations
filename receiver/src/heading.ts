import type { Article } from "./payload.ts";

/**
 * The article without the h1 that opens its body. Use it when the page prints `article.title` as the
 * heading, or readers see the title two times.
 */
export function withoutHeading(article: Article): Article {
  return {
    ...article,
    markdown: article.markdown.replace(/^\s*#[ \t]+\S.*(?:\r?\n)*/, ""),
    html: article.html.replace(/^\s*<h1\b[^>]*>[\s\S]*?<\/h1>\s*/i, ""),
  };
}
