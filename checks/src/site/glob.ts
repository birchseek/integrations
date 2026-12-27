/** Tells if a path matches one of the globs. `*` stays inside a folder and `**` does not. */
export function matches(path: string, globs: readonly string[] = []): boolean {
  return globs.some((glob) => {
    const pattern = glob
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\/\*\*$|\*\*\/?|\*/g, (star) =>
        star === "*" ? "[^/]*" : star === "/**" ? "(?:/.*)?" : ".*",
      );
    return new RegExp(`^${pattern}/?$`).test(path);
  });
}
