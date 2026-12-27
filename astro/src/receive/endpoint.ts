import { createReceiver, memoryStore } from "@birchseek/receiver";
import type { APIRoute } from "astro";
import { getSecret } from "astro:env/server";
import { handler, options } from "virtual:birchseek/receive";

import { createPost } from "./post.ts";

const receive = createReceiver({
  secret: () => getSecret("BIRCHSEEK_SECRET"),
  store: memoryStore(),
  onArticle: (article) => handler(createPost(article, options)),
});

export const ALL: APIRoute = ({ request }) => receive(request);
