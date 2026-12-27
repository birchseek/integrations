/** @import { Answer, Capture, LinkAnswer } from "./types.js" */

/**
 * Runs in the page (`scripting.executeScript`), so it uses nothing from
 * outside its own body. It reads the page and requests three addresses of the
 * same site: the page itself, robots.txt and llms.txt.
 *
 * @returns {Promise<Capture>}
 */
export async function capturePage() {
  /** @param {string} url @returns {Promise<Answer | null>} */
  const read = async (url) => {
    try {
      // Without cookies the site answers as it does to a crawler.
      const response = await fetch(url, {
        credentials: "omit",
        cache: "no-cache",
        signal: AbortSignal.timeout(10_000),
      });
      return {
        status: response.status,
        url: response.url,
        robotsTag: response.headers.get("x-robots-tag") ?? "",
        text: await response.text(),
      };
    } catch {
      return null;
    }
  };

  /** @type {ShadowRoot[]} */
  const shadowRoots = [];
  /** @param {Document | ShadowRoot} root */
  const findShadowRoots = (root) => {
    for (const element of root.querySelectorAll("*")) {
      if (!element.shadowRoot) continue;
      shadowRoots.push(element.shadowRoot);
      findShadowRoots(element.shadowRoot);
    }
  };
  findShadowRoots(document);

  const root = document.documentElement;
  const attributes = [...root.attributes]
    .map(({ name, value }) => ` ${name}="${value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"`)
    .join("");
  const html = `<!doctype html><html${attributes}>${root.getHTML({ shadowRoots })}</html>`;

  const url = location.href;
  const isWeb = location.protocol === "http:" || location.protocol === "https:";
  const [sent, robots, llms] = isWeb
    ? await Promise.all([
        read(url),
        read(`${location.origin}/robots.txt`),
        read(`${location.origin}/llms.txt`),
      ])
    : [null, null, null];
  return { url, contentType: document.contentType, html, sent, robots, llms };
}

/**
 * Runs in the page. Asks each address for its status, without cookies, so a
 * "sign out" link signs nobody out.
 *
 * @param {string[]} urls
 * @returns {Promise<LinkAnswer[]>}
 */
export async function requestLinks(urls) {
  /** @param {string} url @param {"HEAD" | "GET"} method */
  const status = async (url, method) => {
    const response = await fetch(url, {
      method,
      credentials: "omit",
      signal: AbortSignal.timeout(10_000),
    });
    await response.body?.cancel();
    return response.status;
  };
  return Promise.all(
    urls.map(async (url) => {
      try {
        const head = await status(url, "HEAD");
        // Some servers refuse HEAD, or answer it with a wrong error.
        return { url, status: head >= 400 ? await status(url, "GET") : head };
      } catch {
        return { url, status: null };
      }
    }),
  );
}
