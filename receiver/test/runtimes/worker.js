import { createReceiver, memoryStore } from "../../dist/index.js";
import { copyImages } from "../../dist/images.js";

const entries = new Map();
let images = 0;
const receive = createReceiver({
  secret: "whsec_test",
  store: memoryStore(),
  onArticle: async (article) => {
    await copyImages(article, async (image) => {
      if (await image.load()) images++;
      return null;
    });
    if (!entries.has(article.id)) entries.set(article.id, entries.size + 1);
    return { id: entries.get(article.id), status: "draft" };
  },
});

/** The same module runs on Workers, Deno and Bun. */
export default {
  port: globalThis.process?.env?.PORT,
  fetch: (request) =>
    new URL(request.url).pathname === "/images" ? new Response(String(images)) : receive(request),
};
