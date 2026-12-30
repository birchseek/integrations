import birchseek from "@birchseek/vite-plugin";

const { FAIL_ON: failOn, BUILDER } = process.env;

export default {
  base: "/base/",
  builder: BUILDER ? {} : undefined,
  build: { rollupOptions: { input: ["index.html", "about.html", "blog/first/index.html", "blog/second/index.html"] } },
  plugins: [birchseek({ site: "https://example.com", checks: { articles: ["/blog/*"], failOn } })],
};
