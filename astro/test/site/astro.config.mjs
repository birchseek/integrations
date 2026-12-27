import node from "@astrojs/node";
import birchseek from "@birchseek/astro";
import { defineConfig } from "astro/config";

const server = Boolean(process.env.SERVER);

export default defineConfig({
  site: "https://example.com",
  base: "/base",
  redirects: { "/live": "/about" },
  adapter: server ? node({ mode: "standalone" }) : undefined,
  integrations: [
    birchseek({
      receive: { handler: server ? "./src/store.ts" : undefined },
      checks: { failOn: process.env.FAIL_ON },
    }),
  ],
});
