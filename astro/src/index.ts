import { fileURLToPath } from "node:url";

import type { AstroConfig, AstroIntegration, IntegrationResolvedRoute } from "astro";

import { linkResolver } from "./build/links.ts";
import { writeLlmsTxt, type LlmsTxtOptions } from "./build/llms-txt.ts";
import { readPages } from "./build/pages.ts";
import { checkPages, report, type CheckPagesOptions } from "./build/report.ts";
import { virtualConfig, type ReceiveOptions } from "./receive/config.ts";

export interface Options {
  /** The checks of the built pages. `false` turns them off. */
  checks?: CheckPagesOptions | false;
  /** The llms.txt file. `false` turns it off. */
  llmsTxt?: LlmsTxtOptions | false;
  /** The endpoint that receives articles from BirchSeek. Off by default. */
  receive?: ReceiveOptions;
}

export type { CheckPagesOptions, LlmsTxtOptions, ReceiveOptions };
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
        const folder = fileURLToPath(dir);
        const pages = await readPages(folder, built);
        if (options.llmsTxt !== false) {
          await writeLlmsTxt(folder, pages, config, options.llmsTxt ?? {}, logger);
        }
        if (options.checks !== false) {
          const checks = options.checks ?? {};
          const exists = await linkResolver(folder, config, routes);
          report(checkPages(pages, config.site, exists, checks), checks, logger);
        }
      },
    },
  };
}
