/**
 * An element with its attributes and children. Text goes in as text nodes, so
 * nothing from the page can become markup.
 *
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {Record<string, string | boolean | ((event: Event) => void)>} [attributes]
 * @param {...(Node | string | false | null | undefined)} children
 * @returns {HTMLElementTagNameMap[K]}
 */
export function el(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (typeof value === "function") element.addEventListener(name, value);
    else if (value === true) element.setAttribute(name, "");
    else if (value !== false) element.setAttribute(name, value);
  }
  element.append(...children.filter((child) => child !== false && child != null));
  return element;
}

const ROWS_SHOWN = 100;

/** @param {Array<Node | string>} rows @param {string} [className] */
export function list(rows, className = "") {
  const more = rows.length - ROWS_SHOWN;
  return el(
    "ul",
    { class: className, role: "list" },
    ...rows.slice(0, ROWS_SHOWN).map((row) => el("li", {}, row)),
    more > 0 && el("li", { class: "quiet" }, `and ${more.toLocaleString("en")} more`),
  );
}

/** Names and values. @param {Array<[string, Node | string]>} rows */
export const facts = (rows) =>
  el("dl", {}, ...rows.map(([name, value]) => el("div", {}, el("dt", {}, name), el("dd", {}, value))));

/** @param {string} title @param {string} note @param {...(Node | string | false)} content */
export const section = (title, note, ...content) =>
  el(
    "details",
    {},
    el("summary", {}, el("h2", {}, title), note !== "" && el("span", { class: "quiet" }, note)),
    ...content,
  );
