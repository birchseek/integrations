import {
  checkSite,
  readSite,
  writeLlmsTxt,
  type CheckSiteOptions,
  type LlmsTxtOptions,
} from "@birchseek/checks/site";

export interface Options {
  /** The address of the site, for example `https://example.com`. llms.txt needs it. */
  site?: string;
  /** The checks of the built pages. `false` turns them off. */
  checks?: CheckSiteOptions | false;
  /** The llms.txt file. It is on when `site` is set. `false` turns it off. */
  llmsTxt?: LlmsTxtOptions | false;
}

/** The part of the Eleventy configuration that the plugin uses. */
interface EleventyConfig {
  pathPrefix?: string;
  versionCheck(range: string): void;
  on(event: "eleventy.after", listener: (build: EleventyBuild) => Promise<void>): void;
}

interface EleventyBuild {
  directories: { output: string };
  results: { url: string | false; outputPath: string | false }[];
  runMode: "build" | "serve" | "watch";
  outputMode: "fs" | "json" | "ndjson";
}

const log = (text: string) => console.log(`[@birchseek/eleventy-plugin] ${text}`);

export default function birchseek(eleventyConfig: EleventyConfig, options: Options = {}): void {
  eleventyConfig.versionCheck(">=3.0.0");
  const { site: url, checks = {}, llmsTxt = url ? {} : false } = options;
  eleventyConfig.on("eleventy.after", async ({ directories, results, runMode, outputMode }) => {
    if (runMode !== "build" || outputMode !== "fs") return;
    const site = await readSite({
      folder: directories.output,
      paths: results.flatMap(({ url, outputPath }) => (url && outputPath && outputPath.endsWith(".html") ? [url] : [])),
      base: eleventyConfig.pathPrefix,
      url,
    });
    if (llmsTxt) await writeLlmsTxt(site, llmsTxt, log);
    if (checks) checkSite(site, checks, log);
  });
}
