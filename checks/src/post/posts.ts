import { matches } from "../glob.ts";

/** The Markdown files that are posts in most repositories, as globs on the full path. */
export const POSTS: readonly string[] = ["**/{content,blog,posts,_posts,_drafts,articles,news}/**"];

/** Files in those folders that are no posts. */
export const NOT_POSTS: readonly string[] = [
  "**/node_modules/**",
  "**/{README,CHANGELOG,CONTRIBUTING,CODE_OF_CONDUCT,SECURITY,LICENSE,AGENTS,CLAUDE}*",
];

export interface PostGlobs {
  include?: readonly string[];
  /** Files to leave out, also when `include` names them. */
  exclude?: readonly string[];
}

/** Tells if a file is a post. `path` is the full path. */
export function isPost(path: string, { include = POSTS, exclude = NOT_POSTS }: PostGlobs = {}): boolean {
  const slashes = path.replaceAll("\\", "/");
  return matches(slashes, include) && !matches(slashes, exclude);
}
