import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  checkSite,
  findPages,
  readSite,
  writeLlmsTxt,
  type Build,
  type CheckSiteOptions,
  type LlmsTxtOptions,
} from "@birchseek/checks/site";
import type { Plugin, ResolvedConfig } from "vite";

import { FOLDERS, svelteKit } from "./sveltekit.ts";
import { afterPages, vitePress } from "./vitepress.ts";

export interface Options {
  /** The address of the site, for example `https://example.com`. llms.txt needs it. */
  site?: string;
  /**
   * The folder of the built pages. The default is the output folder of Vite or VitePress, and
   * `build` for SvelteKit.
   */
  folder?: string;
  /** The checks of the built pages. `false` turns them off. */
  checks?: CheckSiteOptions | false;
  /** The llms.txt file. It is on when `site` is set. `false` turns it off. */
  llmsTxt?: LlmsTxtOptions | false;
}

const NAME = "@birchseek/vite-plugin";
const log = (text: string) => console.log(`[${NAME}] ${text}`);

export default function birchseek(options: Options = {}): Plugin {
  const { site: url, folder, checks = {}, llmsTxt = url ? {} : false } = options;
  let config: ResolvedConfig;
  let written = false;
  /** A framework builds in `buildApp` and can write pages until the end of it. */
  let waitsForApp = false;

  const check = async (build: Build) => {
    const site = await readSite({ ...build, url });
    if (llmsTxt) await writeLlmsTxt(site, llmsTxt, log);
    if (checks) checkSite(site, checks, log);
  };
  const checkOutput = async () => {
    const build = await findBuild(config, folder);
    if (build) await check(build);
  };

  return {
    name: NAME,
    apply: "build",
    enforce: "post",
    sharedDuringBuild: true,
    configResolved(resolved) {
      config = resolved;
      const site = vitePress(config);
      if (site) afterPages(site, check);
      // Before Vite 7 a plugin has no `buildApp` hook, and `configResolved` has no `this`.
      waitsForApp = Boolean(config.builder && this?.meta.viteVersion);
    },
    writeBundle() {
      written = true;
    },
    closeBundle: {
      order: "post",
      sequential: true,
      async handler() {
        // Vite also calls this hook after a build that failed.
        if (!written || waitsForApp || config.build.watch || vitePress(config)) return;
        const forServer = this.environment
          ? this.environment.name !== "client"
          : Boolean(config.build.ssr);
        // SvelteKit 2 prerenders at the end of its server build.
        if (forServer === Boolean(svelteKit(config))) await checkOutput();
      },
    },
    buildApp: {
      order: "post",
      async handler({ environments }) {
        if (!waitsForApp) return;
        if (Object.values(environments).some(({ isBuilt }) => isBuilt)) await checkOutput();
        // Vite builds each environment after this hook when no plugin did.
        else waitsForApp = false;
      },
    },
  };
}

/** Finds the pages that a tool wrote. */
async function findBuild(config: ResolvedConfig, folder?: string): Promise<Build | null> {
  const { root, build, environments } = config;
  const kit = svelteKit(config);
  if (kit?.adapter && kit.adapter !== "@sveltejs/adapter-static" && !folder) {
    log("The checks read static pages. Use @sveltejs/adapter-static, or set `folder` to the folder of the pages.");
    return null;
  }
  // Vite 5 has no environments.
  const outDir = environments?.client?.build.outDir ?? build.outDir;
  const folders = (folder ? [folder] : kit ? FOLDERS : [outDir]).map((path) => resolve(root, path));
  const found = folders.find((path) => existsSync(path));
  if (!found) {
    throw new Error(`There is no folder ${folders[0]}. Set \`folder\` to the folder of the built pages.`);
  }
  const base = kit?.base ?? config.base;
  return {
    folder: found,
    paths: await findPages(found, { cleanUrls: Boolean(kit) }),
    // The base is `./` for a site that can be in any folder, and an address for files on another host.
    base: base.startsWith("/") ? base : "/",
  };
}
