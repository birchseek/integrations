import { createReceiver, type DeliveryStore } from "@birchseek/receiver";
import type { CollectionSlug, Endpoint, Payload } from "payload";

import { version } from "../package.json";
import { storeArticle } from "./article/store-article.ts";
import type { BirchSeekOptions } from "./options.ts";

const DELIVERIES_KEY = "birchseek:deliveries";
const DELIVERIES_KEPT = 100;

/** `POST /api/birchseek/articles`. The receiver answers the other methods with 405. */
export function endpoints<Slug extends CollectionSlug>(options: BirchSeekOptions<Slug>): Endpoint[] {
  const handler: Endpoint["handler"] = (req) =>
    createReceiver({
      name: `@birchseek/payload-plugin/${version}`,
      secret: options.secret,
      store: deliveries(req.payload),
      onArticle: (article) => storeArticle(req.payload, article, options),
      onError: (error) => req.payload.logger.error({ err: error, msg: "BirchSeek: a delivery failed." }),
    })(req as Request);
  return (["get", "post"] as const).map((method) => ({ path: "/birchseek/articles", method, handler }));
}

/** The last deliveries are in one entry of Payload's key-value store, so no old ones stay behind. */
function deliveries({ kv }: Payload): DeliveryStore {
  const read = async () => (await kv.get<[id: string, answer: string][]>(DELIVERIES_KEY)) ?? [];
  return {
    get: async (id) => (await read()).find(([known]) => known === id)?.[1],
    set: async (id, answer) => kv.set(DELIVERIES_KEY, [...(await read()), [id, answer]].slice(-DELIVERIES_KEPT)),
  };
}
