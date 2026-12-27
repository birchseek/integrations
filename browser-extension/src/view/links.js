/** @import { Facts, Link, LinkAnswer } from "../types.js" */
import { checkableLinks } from "../checks/links.js";
import { count, shorten } from "../words.js";
import { el, list, section } from "./element.js";

const BATCH = 6;

/**
 * @param {Facts} facts
 * @param {(urls: string[]) => Promise<LinkAnswer[]>} request
 * @param {(answers: LinkAnswer[]) => void} onChecked
 */
export function linksView({ page: { links }, url }, request, onChecked) {
  const internal = links.filter((link) => link.internal);
  const external = links.filter((link) => !link.internal);
  const urls = checkableLinks(links, url);
  const status = el("p", { role: "status" });
  const button = el("button", { type: "button", click: check }, `Check ${count(urls.length, "link")} for errors`);

  async function check() {
    button.disabled = true;
    /** @type {LinkAnswer[]} */
    const answers = [];
    try {
      for (let at = 0; at < urls.length; at += BATCH) {
        status.textContent = `${at} of ${urls.length}`;
        answers.push(...(await request(urls.slice(at, at + BATCH))));
      }
    } catch {
      status.textContent = "The page closed or changed before the check ended.";
      button.disabled = false;
      return;
    }
    button.hidden = true;
    const silent = answers.filter((answer) => answer.status === null).length;
    status.textContent = `${count(answers.length - silent, "link")} checked.${silent > 0 ? ` ${count(silent, "link")} gave no answer that this page may read.` : ""}`;
    onChecked(answers);
  }

  return section(
    "Links",
    `${internal.length} internal, ${external.length} external`,
    urls.length > 0 &&
      el(
        "div",
        { class: "link-check" },
        button,
        el("p", { class: "quiet" }, `Requests each address on ${url.host} once from your browser, without cookies. Links to other sites are not requested.`),
        status,
      ),
    ...group("Internal", internal),
    ...group("External", external),
  );
}

/** @param {string} title @param {Link[]} links */
const group = (title, links) =>
  links.length > 0
    ? [
        el("h3", {}, title),
        list(
          links.map((link) =>
            el(
              "div",
              {},
              `${shorten(link.text, 120) || "(no text)"}${link.nofollow ? ", nofollow" : ""}`,
              el("span", { class: "quiet address" }, shorten(link.url, 200)),
            ),
          ),
        ),
      ]
    : [];
