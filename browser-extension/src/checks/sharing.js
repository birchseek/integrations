/** @import { Facts, Finding } from "../types.js" */

/** @param {Facts} facts @returns {Finding[]} */
export function sharing({ page: { tags } }) {
  const image = tags["og:image"] ?? tags["og:image:url"];
  /** @type {Finding[]} */
  const found = [];
  if (!image) {
    found.push({
      id: "share_image",
      level: "problem",
      text: "Shared links show no picture, so people scroll past them: make one of 1200 by 630 pixels and name it in the head.",
      code: '<meta property="og:image" content="https://your-site.com/share.png">',
    });
  } else if (!/^https?:\/\//i.test(image)) {
    found.push({
      id: "share_image",
      level: "problem",
      text: "The address of the picture for shared links is not complete, so most apps do not load it: start it with https://.",
      code: `<meta property="og:image" content="${image}">`,
    });
  }
  const missing = ["og:title", "og:description"].filter((name) => !tags[name]);
  if (missing.length > 0) {
    found.push({
      id: "share_text",
      level: "advice",
      text: `The page has no ${missing.join(" and no ")} tag, so apps choose the text of a shared link: add ${missing.length === 1 ? "it" : "them"} to the head.`,
      code: missing.map((name) => `<meta property="${name}" content="">`).join("\n"),
    });
  }
  if (image && !tags["twitter:card"]) {
    found.push({
      id: "x_card",
      level: "advice",
      text: "The page does not ask X for the large picture, so X can show a small one: add this line to the head.",
      code: '<meta name="twitter:card" content="summary_large_image">',
    });
  }
  return found;
}
