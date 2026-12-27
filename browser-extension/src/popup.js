/** @import { Capture, Facts, Finding, LinkAnswer } from "./types.js" */
import { capturePage, requestLinks } from "./capture.js";
import { runChecks } from "./checks/index.js";
import { brokenLinks } from "./checks/links.js";
import { factsOf } from "./facts.js";
import { canvasMeasure } from "./fit.js";
import { toMarkdown } from "./markdown.js";
import { addressView, crawlersView, headingsView, imagesView, languagesView, scriptsView, structuredDataView } from "./view/details.js";
import { el } from "./view/element.js";
import { findingsView } from "./view/findings.js";
import { linksView } from "./view/links.js";
import { searchResultView, sharedLinkView } from "./view/previews.js";
import { count } from "./words.js";

/** @template {HTMLElement} T @param {string} id */
const byId = (id) => /** @type {T} */ (document.getElementById(id));

const status = byId("status");
const copy = byId("copy");
const audit = byId("audit");

/**
 * Runs a function in the tab. The click on the icon gives the access
 * (`activeTab`), for this tab only.
 *
 * @template {unknown[]} A
 * @template R
 * @param {number} tabId
 * @param {(...args: A) => Promise<R>} func
 * @param {A} args
 */
async function runInTab(tabId, func, ...args) {
  const [frame] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  if (!frame?.result) throw new Error("The page gave no answer.");
  return /** @type {R} */ (frame.result);
}

/** @param {Facts} facts @param {number} tabId */
function show(facts, tabId) {
  let findings = runChecks(facts);
  const lists = el("div");

  const showFindings = () => {
    const problems = findings.filter((finding) => finding.level === "problem").length;
    status.textContent = `${problems} to correct, ${findings.length - problems} to consider`;
    lists.replaceChildren(...findingsView(findings));
  };

  /** @param {LinkAnswer[]} answers */
  const addBrokenLinks = (answers) => {
    findings = [...brokenLinks(answers), ...findings];
    showFindings();
  };

  showFindings();
  byId("report").append(
    lists,
    searchResultView(facts),
    sharedLinkView(facts),
    addressView(facts),
    headingsView(facts),
    imagesView(facts),
    linksView(facts, (urls) => runInTab(tabId, requestLinks, urls), addBrokenLinks),
    structuredDataView(facts),
    languagesView(facts),
    crawlersView(facts),
    scriptsView(facts),
  );

  copy.hidden = false;
  copy.addEventListener("click", async () => {
    await navigator.clipboard.writeText(toMarkdown(facts, findings, new Date()));
    copy.textContent = "Copied";
    setTimeout(() => (copy.textContent = "Copy as Markdown"), 2000);
  });
  showAuditLink(facts.url);
}

/** The audit reads public sites only. @param {URL} url */
function showAuditLink({ hostname, port }) {
  const isPublic = hostname.includes(".") && !port && !/^[\d.]+$|\.(local|localhost|test|internal)$/.test(hostname);
  const link = audit.querySelector("a");
  if (!isPublic || !link) return;
  link.href = `https://birchseek.com/audit/?site=${encodeURIComponent(hostname)}`;
  link.textContent = `Audit all of ${hostname} on birchseek.com`;
  audit.hidden = false;
}

/** A page that reloads itself during the check gets a second try. @param {number} tabId */
async function captureTab(tabId) {
  try {
    return await runInTab(tabId, capturePage);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return runInTab(tabId, capturePage);
  }
}

async function start() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  /** @type {Capture} */
  let capture;
  try {
    if (tab?.id === undefined) throw new Error("No tab");
    capture = await captureTab(tab.id);
  } catch {
    status.textContent = "The browser does not let extensions read this page. Open a web page and try again.";
    return;
  }
  if (!/html/.test(capture.contentType)) {
    status.textContent = "This is a file, and this check reads web pages.";
    return;
  }
  const facts = factsOf(capture, canvasMeasure());
  byId("page").textContent = facts.url.host + (facts.url.pathname === "/" ? "" : facts.url.pathname);
  show(facts, tab.id);
}

start();
