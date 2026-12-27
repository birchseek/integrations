import { checkSite, matches, readSite, type Build, type CheckSiteOptions } from "@birchseek/checks/site";
import { defineNuxtModule, useLogger } from "@nuxt/kit";
import type { NuxtModule } from "@nuxt/schema";

export interface ModuleOptions extends CheckSiteOptions {
  /** The address of the site, for example `https://example.com`. A link to it is internal. */
  site?: string;
}

interface PrerenderedRoute {
  /** The file from the public folder: `/about/index.html`. */
  fileName?: string;
  error?: unknown;
}

const birchseek: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: {
    name: "@birchseek/nuxt",
    configKey: "birchseek",
    compatibility: { nuxt: ">=3.21.0" },
  },
  setup({ site: url, ...options }, nuxt) {
    // Without server rendering, the HTML files have no text.
    if (nuxt.options.dev || !nuxt.options.ssr) return;
    const logger = useLogger("@birchseek/nuxt");
    let build: Build | null = null;

    nuxt.hook("nitro:init", ({ hooks, options: { output, baseURL, routeRules, static: isStatic } }) => {
      const redirects = Object.keys(routeRules).filter((path) => routeRules[path]?.redirect);
      hooks.hook("prerender:done", ({ prerenderedRoutes }: { prerenderedRoutes: PrerenderedRoute[] }) => {
        const pages = prerenderedRoutes.flatMap(({ fileName, error }) =>
          fileName?.endsWith(".html") && !error ? [fileName.replace(/\/index\.html$/, "") || "/"] : [],
        );
        build = {
          folder: output.publicDir,
          // The crawler can find a page two times, with the base and without it.
          paths: [...new Set(pages)],
          base: baseURL,
          url,
          // A server can render each page that has no file.
          answers: (path) => !isStatic || matches(path, redirects),
        };
      });
    });
    // The files of `public/` come after the pages, so the check waits for the end of the build.
    nuxt.hook("close", async () => {
      if (build) checkSite(await readSite(build), options, (text) => logger.info(text));
    });
  },
});

export default birchseek;
