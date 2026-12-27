/** @import { Facts, Finding } from "../types.js" */

const names = {
  language: new Intl.DisplayNames(["en"], { type: "language", fallback: "none" }),
  region: new Intl.DisplayNames(["en"], { type: "region", fallback: "none" }),
};

/** The hreflang links, when the page has any. @param {Facts} facts @returns {Finding[]} */
export function languages({ page, url }) {
  const { alternates } = page;
  if (alternates.length === 0) return [];
  /** @type {Finding[]} */
  const found = [];
  const unknown = [...new Set(alternates.map((a) => a.lang).filter((lang) => !isKnown(lang)))];
  if (unknown.length > 0) {
    found.push({
      id: "hreflang_code",
      level: "problem",
      text: "Google ignores hreflang codes that it does not know: use a language, or a language and a country, such as en or en-GB.",
      items: unknown.map((lang) => lang || "(empty)"),
    });
  }
  const relative = alternates.filter((a) => !/^https?:\/\//i.test(a.href.trim()));
  if (relative.length > 0) {
    found.push({
      id: "hreflang_address",
      level: "problem",
      text: "An hreflang link needs a full address, so Google can ignore these: start each one with https://.",
      items: relative.map((a) => `${a.lang} ${a.href}`),
    });
  }
  const repeated = alternates.filter((a) => alternates.some((b) => same(a.lang, b.lang) && a.url !== b.url));
  if (repeated.length > 0) {
    found.push({
      id: "hreflang_repeated",
      level: "problem",
      text: "The same hreflang code names more than one page, so Google cannot choose: keep one page for each code.",
      items: repeated.map((a) => `${a.lang} ${a.href}`),
    });
  }
  if (!alternates.some((a) => a.url && plain(a.url) === plain(url.href))) {
    found.push({
      id: "hreflang_self",
      level: "problem",
      text: "The hreflang links do not name this page itself, and Google can then ignore the whole set: add a link for this page.",
      code: `<link rel="alternate" hreflang="${page.lang || "en"}" href="${url.origin}${url.pathname}">`,
    });
  }
  return found;
}

/** @param {string} a @param {string} b */
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** @param {string} url */
const plain = (url) => url.split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase();

/** @param {string} code */
export function isKnown(code) {
  if (same(code, "x-default")) return true;
  const [, language, region] = /^([a-z]{2,3})(?:-[a-z]{4})?(?:-([a-z]{2}|\d{3}))?$/i.exec(code) ?? [];
  if (!language || !names.language.of(language)) return false;
  if (!region) return true;
  // `UK` and `EU` have names, but they are not ISO 3166-1 countries.
  return !/^(uk|eu)$/i.test(region) && names.region.of(region.toUpperCase()) !== undefined;
}
