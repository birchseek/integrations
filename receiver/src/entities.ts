const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** The text of an HTML text with the entities that BirchSeek writes. */
export function decodeEntities(html: string): string {
  return html.replace(/&(?:(amp|lt|gt|quot|apos)|#(\d{1,6}));/g, (_, name: string, code: string) =>
    name ? NAMED[name]! : String.fromCodePoint(Number(code)),
  );
}
