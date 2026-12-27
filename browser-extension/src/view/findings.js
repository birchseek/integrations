/** @import { Finding } from "../types.js" */
import { count, shorten } from "../words.js";
import { el, list } from "./element.js";

/** The two lists, the problems first. @param {Finding[]} findings */
export function findingsView(findings) {
  const problems = findings.filter((finding) => finding.level === "problem");
  const advice = findings.filter((finding) => finding.level === "advice");
  return [
    problems.length > 0 ? group("To correct", problems) : el("p", {}, "Nothing to correct on this page."),
    ...(advice.length > 0 ? [group("To consider", advice)] : []),
  ];
}

/** @param {string} title @param {Finding[]} findings */
const group = (title, findings) =>
  el(
    "section",
    { class: "findings" },
    el("h2", {}, title),
    list(
      findings.map((finding) =>
        el("div", {}, el("p", {}, finding.text), finding.items?.length ? items(finding.items) : null, finding.code && el("pre", { tabindex: "0" }, finding.code)),
      ),
    ),
  );

/** @param {string[]} values */
const items = (values) =>
  el(
    "details",
    { open: values.length <= 3 },
    el("summary", {}, count(values.length, "place")),
    list(values.map((value) => shorten(value, 300)), "places"),
  );
