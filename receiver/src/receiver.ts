import { isArticleEvent, type Article, type ArticleEvent } from "./payload.ts";
import { verifySignature } from "./signature.ts";
import type { DeliveryStore } from "./store.ts";

/** What the site did with an article. */
export interface Stored {
  /** The id of the entry on the site. */
  id: string | number;
  /** BirchSeek starts its index checks when this is `published`. */
  status: "draft" | "published";
  /** The public address of the entry. */
  url?: string;
}

export interface Delivery {
  /** The same on each retry. */
  id: string | null;
  site: ArticleEvent["site"];
}

export interface ReceiverOptions {
  /** The signing secret of the connector, or a function that reads it. No secret answers 401. */
  secret:
    | string
    | null
    | undefined
    | (() => string | null | undefined | Promise<string | null | undefined>);
  /**
   * Creates or updates the entry with the key `article.id`. An error here answers 500, and BirchSeek
   * sends the article again later.
   */
  onArticle: (article: Article, delivery: Delivery) => Stored | Promise<Stored>;
  /** Without it, a repeated delivery calls `onArticle` again. */
  store?: DeliveryStore;
  /** Gets each error of `onArticle` and of the store. The default writes it to the console. */
  onError?: (error: unknown) => void;
  /** The name and version that a ping answers with. */
  name?: string;
}

/** The version in package.json. A test keeps the two equal. */
export const VERSION = "0.1.2";

const answer = (status: number, body: object, headers?: HeadersInit) =>
  Response.json(body, { status, headers });
const refuse = (status: number, error: string, headers?: HeadersInit) =>
  answer(status, { ok: false, error }, headers);

/** Makes the function that answers the deliveries of BirchSeek. */
export function createReceiver(options: ReceiverOptions): (request: Request) => Promise<Response> {
  const { onArticle, store, name = `@birchseek/receiver/${VERSION}` } = options;
  const onError =
    options.onError ?? ((error: unknown) => console.error("BirchSeek delivery failed:", error));

  return async (request) => {
    if (request.method !== "POST") return refuse(405, "Send a POST request.", { allow: "POST" });
    try {
      const secret =
        typeof options.secret === "function" ? await options.secret() : options.secret;
      const raw = new Uint8Array(await request.arrayBuffer());
      if (!(await verifySignature(raw, request.headers.get("x-birchseek-signature"), secret))) {
        return refuse(401, "The signature is not valid.");
      }
      const body = parse(raw);
      if (body?.event === "ping") return answer(200, { ok: true, receiver: name });
      if (!isArticleEvent(body)) return refuse(400, "The body is not a known event.");
      if (body.test === true) return answer(200, { ok: true, test: true });

      const id = request.headers.get("x-birchseek-delivery-id");
      const before = id ? await store?.get(id) : null;
      if (before) return answer(200, JSON.parse(before) as object);
      const stored = await onArticle(body.article, { id, site: body.site ?? null });
      const result = { ok: true, ...stored, id: String(stored.id) };
      if (id) await store?.set(id, JSON.stringify(result));
      return answer(200, result);
    } catch (error) {
      onError(error);
      return refuse(500, "The site could not store the article.");
    }
  };
}

function parse(raw: Uint8Array): { event?: unknown; test?: unknown } | null {
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  } catch {
    return null;
  }
}
