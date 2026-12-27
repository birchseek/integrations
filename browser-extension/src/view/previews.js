/** @import { Facts, Fit } from "../types.js" */
import { SURFACES } from "../fit.js";
import { el, facts as rows, section } from "./element.js";

/** The page as a Google result. @param {Facts} facts */
export function searchResultView({ page, fits, url }) {
  /** @param {Fit} fit @param {number} limit */
  const width = (fit, limit) => `${fit.width} of ${limit} pixels${fit.cut ? ", cut" : ""}`;
  return section(
    "Search result",
    "",
    el(
      "div",
      { class: "result" },
      el("p", { class: "quiet" }, url.host + url.pathname),
      el("p", { class: "result-title" }, fits.title.shown || "(no title)"),
      el("p", {}, fits.description.shown || "(no description)"),
    ),
    rows([
      ["Title", page.titles[0] ? width(fits.title, SURFACES.title.width) : "None"],
      ["Title on a phone", page.titles[0] ? (fits.phoneTitle.cut ? "Cut after two lines" : "Fits on two lines") : "None"],
      ["Description", page.descriptions[0] ? width(fits.description, SURFACES.description.width) : "None"],
      ["Description on a phone", page.descriptions[0] ? width(fits.phoneDescription, SURFACES.phoneDescription.width) : "None"],
    ]),
  );
}

/** The page as a shared link. @param {Facts} facts */
export function sharedLinkView({ page, url }) {
  const { tags } = page;
  const title = tags["og:title"] || page.titles[0] || url.host;
  const description = tags["og:description"] || page.descriptions[0] || "";
  const image = tags["og:image"] || tags["og:image:url"] || "";
  const xImage = tags["twitter:image"] || image;
  const xLarge = tags["twitter:card"] === "summary_large_image";
  return section(
    "Shared link",
    "",
    el("h3", {}, "Facebook and LinkedIn"),
    card({ title, description, image, host: url.host, large: true }),
    el("h3", {}, "X"),
    card({
      title: tags["twitter:title"] || title,
      description: xLarge ? "" : tags["twitter:description"] || description,
      image: xImage,
      host: url.host,
      large: xLarge,
    }),
  );

  /** @param {{ title: string, description: string, image: string, host: string, large: boolean }} link */
  function card(link) {
    return el(
      "div",
      { class: link.large ? "card large" : "card" },
      link.image ? picture(new URL(link.image, url).href) : el("p", { class: "picture quiet" }, "No picture"),
      el(
        "div",
        {},
        el("p", { class: "card-title" }, link.title),
        link.description !== "" && el("p", { class: "clip" }, link.description),
        el("p", { class: "quiet" }, link.host),
      ),
    );
  }
}

/** @param {string} src */
function picture(src) {
  const image = el("img", { src, alt: "", class: "picture", loading: "lazy", referrerpolicy: "no-referrer" });
  image.addEventListener("error", () => {
    const text = "The picture did not load here. Open its address to see if it works: ";
    image.replaceWith(
      el("p", { class: "picture quiet" }, text, el("a", { href: src, target: "_blank", rel: "noreferrer" }, src)),
    );
  });
  return image;
}
