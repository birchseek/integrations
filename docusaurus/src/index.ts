import type { CheckSiteOptions } from "@birchseek/checks/site" with { "resolution-mode": "import" };
import type { LoadContext, Plugin } from "@docusaurus/types";

export type Options = CheckSiteOptions;

const NAME = "@birchseek/docusaurus-plugin";

export default function birchseek(_context: LoadContext, options: Options): Plugin {
  return {
    name: NAME,
    async postBuild({ outDir, baseUrl, routesPaths, siteConfig, i18n }) {
      // The checks are an ES module, and Docusaurus loads a plugin with `require`.
      const { checkSite, readSite } = await import("@birchseek/checks/site");
      // Docusaurus builds one language after the other, each in a folder of the first one.
      const others = i18n.locales.filter((locale) => locale !== i18n.currentLocale);
      const site = await readSite({
        folder: outDir,
        paths: routesPaths.map((path) => `/${path.slice(baseUrl.length)}`),
        base: baseUrl,
        url: siteConfig.url,
        answers: (path) => others.some((locale) => `${path}/`.startsWith(`/${locale}/`)),
      });
      checkSite(site, options, (text) => console.log(`[${NAME}] ${text}`));
    },
  };
}
