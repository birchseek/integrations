import birchseek from "@birchseek/vite-plugin";
import { sveltekit } from "@sveltejs/kit/vite";

export default {
  plugins: [
    birchseek({ site: "https://example.com", checks: { articles: ["/blog/*"], failOn: process.env.FAIL_ON } }),
    sveltekit(),
  ],
};
