import { createReceiver } from "@birchseek/receiver";
import { toNodeHandler } from "@birchseek/receiver/node";
import type { Core } from "@strapi/strapi";

import { version } from "../../package.json";
import { storeArticle } from "./article/store-article.ts";
import { pluginStore } from "./store.ts";

export const endpointPath = (strapi: Core.Strapi) =>
  `${strapi.config.get("api.rest.prefix", "/api").replace(/\/$/, "")}/birchseek/articles`;

/**
 * Answers the deliveries of BirchSeek. It runs before Strapi's own middlewares, because the signature
 * is over the raw body and Strapi's body parser keeps only the parsed one.
 */
export function registerEndpoint(strapi: Core.Strapi): void {
  const store = pluginStore(strapi);
  const receive = createReceiver({
    name: `@birchseek/strapi-plugin/${version}`,
    secret: store.secret,
    store: store.deliveries,
    onError: (error) => strapi.log.error("BirchSeek: a delivery failed.", error),
    onArticle: async (article) => {
      const finish = (result: string) =>
        store.saveLastDelivery({ at: new Date().toISOString(), title: article.title, result });
      try {
        const { stored, note } = await storeArticle(strapi, article, await store.settings());
        await finish(note ?? (stored.status === "published" ? "Published" : "Saved as a draft"));
        return stored;
      } catch (error) {
        await finish(`Failed: ${(error as Error).message}`);
        throw error;
      }
    },
  });
  const handle = toNodeHandler(receive);
  const path = endpointPath(strapi);
  strapi.server.use(async (ctx, next) => {
    if (ctx.path.replace(/\/$/, "") !== path) return next();
    // Koa must not write a second answer.
    ctx.respond = false;
    await handle(ctx.req, ctx.res);
  });
}
