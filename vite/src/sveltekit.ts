import type { ResolvedConfig } from "vite";

/** The part of the SvelteKit options that the plugin uses. */
interface Options {
  adapter?: { name: string };
  paths: { base: string };
}

export interface SvelteKit {
  /** The path of the site on its host. */
  base: string;
  /** The name of the adapter. Versions before 2.62 do not tell it. */
  adapter?: string;
}

/** The default folders of `@sveltejs/adapter-static`. The second one is for a build on Vercel. */
export const FOLDERS = ["build", ".vercel/output/static"];

export function svelteKit({ plugins, base }: ResolvedConfig): SvelteKit | undefined {
  const setup = plugins.find(({ name }) => name === "vite-plugin-sveltekit-setup");
  if (!setup) return undefined;
  const all = (setup.api as { options?: Partial<Options> & { kit?: Options } } | undefined)?.options;
  // SvelteKit 2 has its options in `kit`.
  const { paths, adapter } = all?.kit ?? all ?? {};
  return { base: paths ? paths.base || "/" : base, adapter: adapter?.name };
}
