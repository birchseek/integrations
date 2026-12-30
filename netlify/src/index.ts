import { existsSync, readdirSync } from "node:fs";
import {
  findPages,
  readSite,
  redirects,
  reportSite,
  writeLlmsTxt,
  type CheckSiteOptions,
  type SiteReport,
} from "@birchseek/checks/site";

interface Inputs extends CheckSiteOptions {
  site?: string;
  llmsTxt: boolean;
}

/** The part of the event that the plugin uses. */
interface BuildEvent {
  inputs: Inputs;
  constants: { PUBLISH_DIR: string };
  netlifyConfig: { redirects: { from: string }[] };
  utils: {
    build: { failBuild(message: string): never };
    status: { show(status: { title: string; summary: string; text: string }): void };
  };
}

/** The folders where a framework puts the functions that render its pages. */
const SERVER = [
  ".netlify/functions-internal",
  ".netlify/v1/functions",
  ".netlify/edge-functions",
  ".netlify/v1/edge-functions",
];
/** The deploy log has the full report. */
const SUMMARY_LINES = 200;

export async function onPostBuild({ inputs, constants, netlifyConfig, utils }: BuildEvent): Promise<void> {
  const { site: url = process.env.URL, llmsTxt, ...options } = inputs;
  const folder = constants.PUBLISH_DIR;
  const rendersPages = SERVER.some((path) => existsSync(path) && readdirSync(path).length > 0);
  const redirected = redirects(netlifyConfig.redirects.map(({ from }) => from));
  const site = await readSite({
    folder,
    paths: existsSync(folder) ? await findPages(folder) : [],
    url,
    answers: (path) => rendersPages || path.startsWith("/.netlify/") || redirected(path),
  });
  if (llmsTxt) await writeLlmsTxt(site, {}, console.log);

  let report: SiteReport;
  try {
    report = reportSite(site, options);
  } catch (error) {
    return utils.build.failBuild(error instanceof Error ? error.message : String(error));
  }
  const { summary, details, failure } = report;
  console.log(details ? `${summary}\n${details}\n` : summary);
  if (failure) utils.build.failBuild(failure);
  utils.status.show({ title: "SEO check", summary, text: shorten(details) });
}

function shorten(details: string): string {
  const lines = details.replace(/^\n/, "").split("\n");
  if (lines.length <= SUMMARY_LINES) return lines.join("\n");
  const left = lines.length - SUMMARY_LINES;
  return `${lines.slice(0, SUMMARY_LINES).join("\n")}\n\nThe deploy log has ${left} more lines.`;
}
