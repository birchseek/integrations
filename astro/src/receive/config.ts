import { isAbsolute, resolve } from "node:path";

import type { AstroConfig } from "astro";

import type { PostOptions } from "./post.ts";

export interface ReceiveOptions extends Partial<PostOptions> {
  /** The path of the endpoint. The default is `/api/birchseek`. */
  route?: string;
  /**
   * A module, from the root of the project, whose default export stores a post in production, for
   * example with a commit. In development the endpoint writes to the content folder.
   */
  handler?: string;
}

type Plugin = NonNullable<NonNullable<AstroConfig["vite"]["plugins"]>[number]>;

const ID = "virtual:birchseek/receive";

/** Gives the endpoint its options, and the one storage that the build needs. */
export function virtualConfig(
  { route: _route, handler, ...post }: ReceiveOptions,
  command: "dev" | "build",
  root: string,
): Plugin {
  const options: PostOptions = {
    folder: "src/content/blog",
    format: "md",
    publish: false,
    fields: {},
    ...post,
  };
  const storage =
    command === "dev"
      ? `import { writeToFolder } from "@birchseek/astro/folder";
export const handler = writeToFolder(${JSON.stringify(root)});`
      : `export { default as handler } from ${JSON.stringify(isAbsolute(handler!) ? handler : resolve(root, handler!))};`;
  return {
    name: "@birchseek/astro",
    resolveId: (id: string) => (id === ID ? `\0${ID}` : undefined),
    load: (id: string) =>
      id === `\0${ID}` ? `${storage}\nexport const options = ${JSON.stringify(options)};` : undefined,
  };
}
