/** The opening HTML and JSX tags in a piece of Markdown. */
export interface Tag {
  name: string;
  attributes: Map<string, string>;
  start: number;
  end: number;
}

const TAG = /<([a-z][\w.:-]*)((?:\s+[^\s=<>/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/gi;
const ATTRIBUTE = /([^\s=<>/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

export function tags(html: string): Tag[] {
  return [...html.replace(/<!--[\s\S]*?(?:-->|$)/g, (c) => " ".repeat(c.length)).matchAll(TAG)].map(
    (match) => ({
      name: match[1]!,
      attributes: new Map(
        [...match[2]!.matchAll(ATTRIBUTE)].map((a) => [a[1]!, a[2] ?? a[3] ?? a[4] ?? ""]),
      ),
      start: match.index,
      end: match.index + match[0].length,
    }),
  );
}
