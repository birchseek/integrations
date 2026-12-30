import { createReceiver, type Article, type DeliveryStore } from "@birchseek/receiver";
import type { SanityClient } from "@sanity/client";

import { version } from "../../package.json";
import type { FieldPaths } from "../fields.ts";
import { storeArticle } from "./store-article.ts";

export interface SanityReceiverOptions {
  /** A client with a token that can write, for example one with the role Editor. */
  client: SanityClient;
  /** The signing secret of the Webhook connector. Without it each delivery is refused. */
  secret: string | undefined;
  /** The document type of your articles. */
  type: string;
  fields: FieldPaths;
  /** `markdown` when the body is a text field. The default is Portable Text. */
  bodyFormat?: "portableText" | "markdown";
  /** Publishes a new document at once. The default saves a draft. */
  publish?: boolean;
  /** The public address of a document. */
  url?: (document: Record<string, unknown>) => string;
  /** Values for the other fields of a new document, for example an author reference. */
  values?: (article: Article) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** The field of an image that gets the alt text. The default is `alt`, and `null` leaves it out. */
  altField?: string | null;
  /** The type in the body for a table, for example `table` with the plugin `@sanity/table`. */
  tableType?: string;
  /** Gets each error. The default writes it to the console. */
  onError?: (error: unknown) => void;
}

/** Makes the function that answers the deliveries of BirchSeek. It takes a web `Request`. */
export function createSanityReceiver(options: SanityReceiverOptions): (request: Request) => Promise<Response> {
  const client = options.client.withConfig({ useCdn: false, perspective: "raw" });
  return createReceiver({
    name: `@birchseek/sanity-plugin/${version}`,
    secret: options.secret,
    store: deliveries(client),
    onError: options.onError,
    onArticle: (article) => storeArticle(client, article, options),
  });
}

/** The dot in the id keeps the document out of the answers to visitors, also in a public dataset. */
const DELIVERIES = "birchseek.deliveries";
const DELIVERIES_KEPT = 100;

function deliveries(client: SanityClient): DeliveryStore {
  type Item = { _key: string; answer: string };
  const read = async () => ((await client.getDocument(DELIVERIES)) as { items?: Item[] } | undefined)?.items ?? [];
  return {
    get: async (id) => (await read()).find(({ _key }) => _key === id)?.answer,
    set: async (id, answer) => {
      const items = [...(await read()), { _key: id, answer }].slice(-DELIVERIES_KEPT);
      await client.createOrReplace({ _id: DELIVERIES, _type: DELIVERIES, items });
    },
  };
}
