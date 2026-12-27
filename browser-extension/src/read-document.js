/** @import { Alternate, PageDocument, Heading, Image, JsonLd, Link } from "./types.js" */
import { countWords, oneLine, shorten } from "./words.js";

const NOT_TEXT = "script, style, noscript, svg, template:not([shadowrootmode])";

/**
 * The facts of an HTML document. The page as it is now and the HTML that the
 * server sends both go through here, so they compare like for like.
 *
 * @param {string} html
 * @param {string} pageUrl
 * @returns {PageDocument}
 */
export function readDocument(html, pageUrl) {
  const doc = new DOMParser().parseFromString(withoutNoscript(html), "text/html");
  const base = resolve(doc.querySelector("base[href]")?.getAttribute("href") ?? "", pageUrl) ?? pageUrl;
  const roots = allRoots(doc);
  /** @param {string} selector @returns {Element[]} */
  const all = (selector) => roots.flatMap((root) => [...root.querySelectorAll(selector)]);
  const metas = [...doc.querySelectorAll("meta[content]")].map((meta) => ({
    name: (meta.getAttribute("name") ?? meta.getAttribute("property") ?? "").toLowerCase(),
    content: oneLine(meta.getAttribute("content") ?? ""),
  }));
  /** @param {string} name */
  const contents = (name) => metas.filter((m) => m.name === name && m.content).map((m) => m.content);
  const texts = visibleTexts(doc);

  return {
    titles: [...doc.querySelectorAll("title")]
      .filter((title) => !title.closest("svg"))
      .map((title) => oneLine(title.textContent ?? ""))
      .filter(Boolean),
    descriptions: contents("description"),
    canonicals: linksWithRel(doc, "canonical")
      .map((link) => resolve(link.getAttribute("href") ?? "", base))
      .filter((url) => url !== null),
    robots: [...contents("robots"), ...contents("googlebot")],
    lang: doc.documentElement.getAttribute("lang")?.trim() ?? "",
    viewport: contents("viewport")[0] ?? "",
    headings: all("h1, h2, h3, h4, h5, h6").map(readHeading),
    images: all("img").filter((img) => !isPixel(img)).map((img) => readImage(img, base)),
    links: all("a[href]").flatMap((a) => readLink(a, base, pageUrl)),
    tags: firstOfEach(metas.filter((m) => /^(og|article|twitter):/.test(m.name) && m.content)),
    jsonLd: all('script[type="application/ld+json" i]')
      .map((script) => (script.textContent ?? "").trim())
      .filter(Boolean)
      .map(readJsonLd),
    alternates: linksWithRel(doc, "alternate")
      .filter((link) => link.hasAttribute("hreflang"))
      .map((link) => readAlternate(link, base)),
    words: texts.reduce((sum, text) => sum + countWords(text), 0),
    texts,
  };
}

/**
 * The parser runs without scripts, so it would read the content of `noscript`
 * as part of the page. A tracking image in the head would even end the head.
 *
 * @param {string} html
 */
function withoutNoscript(html) {
  return html.replace(
    /<script\b[\s\S]*?<\/script\s*>|<!--[\s\S]*?-->|<noscript\b[\s\S]*?<\/noscript\s*>/gi,
    (match) => (/^<noscript/i.test(match) ? "" : match),
  );
}

/** The document and its declared shadow roots, nested ones too. @param {Document} doc */
function allRoots(doc) {
  /** @type {Array<Document | DocumentFragment>} */
  const roots = [doc];
  for (const root of roots) {
    for (const template of root.querySelectorAll("template[shadowrootmode]")) {
      roots.push(/** @type {HTMLTemplateElement} */ (template).content);
    }
  }
  return roots;
}

/** @param {string} address @param {string} base */
function resolve(address, base) {
  try {
    const url = new URL(address.trim(), base);
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

/** @param {Document} doc @param {string} rel */
const linksWithRel = (doc, rel) =>
  [...doc.querySelectorAll("link[rel][href]")].filter((link) => relOf(link).includes(rel));

/** @param {Element} element */
const relOf = (element) => (element.getAttribute("rel") ?? "").toLowerCase().split(/\s+/);

/** @param {Array<{ name: string, content: string }>} metas */
function firstOfEach(metas) {
  /** @type {Record<string, string>} */
  const tags = {};
  for (const { name, content } of metas) tags[name] ??= content;
  return tags;
}

/** What a screen reader says for an element, near enough. @param {Element} element */
function nameOf(element) {
  const copy = /** @type {Element} */ (element.cloneNode(true));
  for (const hidden of copy.querySelectorAll("script, style")) hidden.remove();
  const text = oneLine(copy.textContent ?? "");
  if (text) return text;
  const labels = [element, ...element.querySelectorAll("[alt], [aria-label], [title]")].map(
    (part) => part.getAttribute("aria-label") || part.getAttribute("alt") || part.getAttribute("title"),
  );
  const labelledBy = element.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
  const others = labelledBy.map((id) => element.ownerDocument.getElementById(id)?.textContent);
  return oneLine([...labels, ...others].filter(Boolean).join(" "));
}

/** @param {Element} element @returns {Heading} */
const readHeading = (element) => ({ level: Number(element.tagName[1]), text: nameOf(element) });

/** Tracking pixels. @param {Element} img */
const isPixel = (img) => img.getAttribute("width") === "1" && img.getAttribute("height") === "1";

/** @param {Element} img @param {string} base @returns {Image} */
function readImage(img, base) {
  const src = img.getAttribute("src") || img.getAttribute("data-src") || "";
  return {
    src: src.startsWith("data:") ? shorten(src, 40) : (resolve(src, base) ?? src),
    alt: img.getAttribute("alt"),
    hidden:
      ["presentation", "none"].includes(img.getAttribute("role") ?? "") ||
      img.closest('[aria-hidden="true"]') !== null,
  };
}

/** @param {Element} a @param {string} base @param {string} pageUrl @returns {Link[]} */
function readLink(a, base, pageUrl) {
  const href = a.getAttribute("href")?.trim() ?? "";
  const url = resolve(href, base);
  // A link to a place on the same page leads nowhere else.
  if (href.startsWith("#") || !url || !/^https?:/.test(url)) return [];
  const rel = relOf(a);
  return [
    {
      url,
      text: nameOf(a),
      internal: sameSite(new URL(url).hostname, new URL(pageUrl).hostname),
      hidden: a.closest('[aria-hidden="true"], [hidden]') !== null,
      nofollow: ["nofollow", "sponsored", "ugc"].some((value) => rel.includes(value)),
    },
  ];
}

/** `blog.a.com` and `www.a.com` are one site. @param {string} a @param {string} b */
function sameSite(a, b) {
  const [one, other] = [a, b].map((host) => host.replace(/^www\./, ""));
  return one === other || one.endsWith(`.${other}`) || other.endsWith(`.${one}`);
}

/** @param {string} text @returns {JsonLd} */
function readJsonLd(text) {
  const start = shorten(oneLine(text), 80);
  try {
    const value = JSON.parse(text);
    /** @type {Set<string>} */
    const types = new Set();
    collectTypes(value, types);
    const top = [value].flat();
    return {
      types: [...types],
      hasContext: top.some((item) => item !== null && typeof item === "object" && "@context" in item),
      error: null,
      start,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { types: [], hasContext: false, error: oneLine(message.replace(/^JSON\.parse: /, "")), start };
  }
}

/** Every `@type`, nested ones included. @param {unknown} value @param {Set<string>} types */
function collectTypes(value, types) {
  if (value === null || typeof value !== "object") return;
  for (const type of [/** @type {Record<string, unknown>} */ (value)["@type"]].flat()) {
    if (typeof type === "string") types.add(type);
  }
  for (const nested of Object.values(value)) collectTypes(nested, types);
}

/** @param {Element} link @param {string} base @returns {Alternate} */
function readAlternate(link, base) {
  const href = link.getAttribute("href") ?? "";
  return { lang: link.getAttribute("hreflang")?.trim() ?? "", href, url: resolve(href, base) };
}

/** @param {Document} doc */
function visibleTexts(doc) {
  /** @type {string[]} */
  const texts = [];
  /** @param {Node} node */
  const walk = (node) => {
    if (node.nodeType === 3) {
      const text = oneLine(node.nodeValue ?? "");
      if (text) texts.push(text);
      return;
    }
    if (node.nodeType === 1 && /** @type {Element} */ (node).matches(NOT_TEXT)) return;
    const template = /** @type {HTMLTemplateElement} */ (node);
    for (const child of template.content?.nodeType === 11 ? template.content.childNodes : node.childNodes) {
      walk(child);
    }
  };
  if (doc.body) walk(doc.body);
  return texts;
}
