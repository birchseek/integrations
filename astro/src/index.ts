import { fileURLToPath } from "node:url";

import {
  checkSite,
  readSite,
  writeLlmsTxt,
  type CheckSiteOptions,
  type LlmsTxtOptions,
} from "@birchseek/checks/site";
import type { AstroConfig, AstroIntegration, IntegrationResolvedRoute } from "astro";

import { virtualConfig, type ReceiveOptions } from "./receive/config.ts";

export interface Options {
  /** The checks of the built pages. `false` turns them off. */
  checks?: CheckSiteOptions | false;
  /** The llms.txt file. `false` turns it off. */
  llmsTxt?: LlmsTxtOptions | false;
  /** The endpoint that receives articles from BirchSeek. Off by default. */
  receive?: ReceiveOptions;
}

export type { CheckSiteOptions, LlmsTxtOptions, ReceiveOptions };
export type { ArticleHandler, Post, PostImage } from "./receive/post.ts";

export default function birchseek(options: Options = {}): AstroIntegration {
  let config: AstroConfig;
  let routes: IntegrationResolvedRoute[] = [];

  return {
    name: "@birchseek/astro",
    hooks: {
      "astro:config:setup": ({ command, config: { root }, injectRoute, updateConfig, logger }) => {
        const { receive } = options;
        if (!receive || (command !== "dev" && command !== "build")) return;
        if (command === "build" && !receive.handler) {
          logger.info("The receiver runs in development only, because it has no `handler`.");
          return;
        }
        updateConfig({
          vite: {
            plugins: [virtualConfig(receive, command, fileURLToPath(root))],
            // Vite has to process the endpoint, because it imports the virtual module.
            ssr: { noExternal: ["@birchseek/astro"] },
          },
        });
        injectRoute({
          pattern: receive.route ?? "/api/birchseek",
          entrypoint: "@birchseek/astro/endpoint",
          prerender: false,
        });
      },
      "astro:config:done": (done) => {
        config = done.config;
      },
      "astro:routes:resolved": (resolved) => {
        routes = resolved.routes;
      },
      "astro:build:done": async ({ dir, pages: built, logger }) => {
        const { site: url, base, build } = config;
        const answering = routes.filter((r) => !r.isPrerendered || r.type === "redirect");
        const site = await readSite({
          folder: fileURLToPath(dir),
          paths: built.map(({ pathname }) => {
            const path = `/${pathname.replace(/^\//, "")}`;
            return build.format === "file" ? path.replace(/(.)\/$/, "$1") : path;
          }),
          base,
          url,
          answers: (path) => answering.some((r) => r.patternRegex.test(path)),
        });
        const log = (text: string) => logger.info(text);
        if (options.llmsTxt !== false) await writeLlmsTxt(site, options.llmsTxt ?? {}, log);
        if (options.checks !== false) checkSite(site, options.checks ?? {}, log);
      },
    },
  };
}
