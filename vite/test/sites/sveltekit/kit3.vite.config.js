import birchseek from "@birchseek/vite-plugin";
import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";

export default {
  plugins: [
    birchseek({ site: "https://example.com", checks: { articles: ["/blog/*"], failOn: process.env.FAIL_ON } }),
    sveltekit({ adapter: adapter(), paths: { base: "/base" }, prerender: { handleHttpError: "ignore" } }),
  ],
};
