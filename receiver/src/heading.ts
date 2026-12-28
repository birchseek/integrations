import { decodeEntities } from "./entities.ts";
import type { Article } from "./payload.ts";

const MARKDOWN = /^\s*#[ \t]+(\S[^\r\n]*?)(?:[ \t]+#+)?[ \t]*(?:[\r\n]+|$)/;
const HTML = /^\s*<h1\b[^>]*>([\s\S]*?)<\/h1>\s*/i;

/**
 * The article without the h1 that opens its body, when that h1 repeats `article.title`. Use it when
 * the page prints `article.title` as the heading, or readers see the title two times.
 */
export function withoutHeading(article: Article): Article {
  const title = normalize(article.title);
  const cut = (body: string, pattern: RegExp, text: (heading: string) => string) => {
    const match = pattern.exec(body);
    return match && normalize(text(match[1]!)) === title ? body.slice(match[0].length) : body;
  };
  return {
    ...article,
    markdown: cut(article.markdown, MARKDOWN, (heading) => heading),
    html: cut(article.html, HTML, (heading) => heading.replace(/<[^>]*>/g, "")),
  };
}

const normalize = (text: string) => decodeEntities(text).trim().toLowerCase();
