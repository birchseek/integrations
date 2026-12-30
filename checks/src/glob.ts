/**
 * Tells if a path matches one of the globs. `*` stays inside a folder and `**` does not. `{a,b}` is
 * one of the two.
 */
export function matches(path: string, globs: readonly string[] = []): boolean {
  return globs.some((glob) => {
    const pattern = glob
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\\\{([^{}]*)\\\}/g, (_, names: string) => `(?:${names.replaceAll(",", "|")})`)
      .replace(/\/\*\*$|\*\*\/|\*\*|\*/g, (stars) => STARS[stars]!);
    return new RegExp(`^${pattern}/?$`).test(path);
  });
}

const STARS: Record<string, string> = {
  "/**": "(?:/.*)?",
  "**/": "(?:.*/)?",
  "**": ".*",
  "*": "[^/]*",
};
