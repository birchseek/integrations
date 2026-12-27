import type { Article } from "./payload.ts";

/** The only host that images are fetched from. */
const HOST = "https://api.birchseek.com/";
const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const EXTENSIONS: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/avif": "avif",
};

export interface RemoteImage {
  url: string;
  alt: string;
  /** The same for the same file, without an extension. Look it up before you call `load`. */
  key: string;
  /** Fetches the file. `null` when it is not an image that a receiver may copy. */
  load: () => Promise<{ bytes: Uint8Array<ArrayBuffer>; mime: string; extension: string } | null>;
}

/**
 * Gives each BirchSeek image of an article to `save`, and returns the article with the addresses
 * that `save` returned. When `save` returns `null` or fails, the image keeps its BirchSeek address.
 */
export async function copyImages(
  article: Article,
  save: (image: RemoteImage) => Promise<string | null | undefined>,
): Promise<Article> {
  const alts = new Map<string, string>();
  const hashes = new Map<string, string>();
  for (const image of [article.featured_image, ...(article.images ?? [])]) {
    if (!image) continue;
    alts.set(image.url, image.alt);
    hashes.set(image.url, image.sha256);
  }
  for (const [tag] of article.html.matchAll(/<img\b[^>]*>/gi)) {
    const url = attribute(tag, "src");
    if (url && !alts.has(url)) alts.set(url, attribute(tag, "alt") ?? "");
  }

  const copies = new Map<string, string>();
  await Promise.all(
    [...alts].map(async ([url, alt]) => {
      if (!url.startsWith(HOST)) return;
      const hash = hashes.get(url);
      const key = hash && /^[\da-f]{64}$/i.test(hash) ? hash.toLowerCase() : await sha256(url);
      const copy = await save({ url, alt, key, load: () => fetchImage(url) }).catch(() => null);
      if (copy) copies.set(url, copy);
    }),
  );
  if (copies.size === 0) return article;

  const swap = (text: string) => {
    for (const [url, copy] of copies) {
      const exact = new RegExp(`${url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w./-])`, "g");
      text = text.replace(exact, () => copy);
    }
    return text;
  };
  const move = <T extends { url: string }>(image: T): T => ({
    ...image,
    url: copies.get(image.url) ?? image.url,
  });
  return {
    ...article,
    html: swap(article.html),
    markdown: swap(article.markdown),
    featured_image: article.featured_image && move(article.featured_image),
    images: article.images?.map(move),
  };
}

function attribute(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
  return (match?.[1] ?? match?.[2])
    ?.replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function fetchImage(url: string): ReturnType<RemoteImage["load"]> {
  if (!url.startsWith(HOST)) return null;
  // `manual` and not `error`: Cloudflare Workers has no `error`.
  const response = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const mime = (response.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  const extension = EXTENSIONS[mime];
  if (response.status !== 200 || !extension || !response.body) {
    await response.body?.cancel();
    return null;
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return { bytes, mime, extension };
}
