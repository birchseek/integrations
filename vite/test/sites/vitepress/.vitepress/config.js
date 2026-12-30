import birchseek from "@birchseek/vite-plugin";

const { FAIL_ON: failOn, CLEAN } = process.env;

export default {
  title: "Northfield Desk",
  description: "Oak desks made to order in our own workshop, and delivered to your room in three weeks.",
  base: "/base/",
  cleanUrls: Boolean(CLEAN),
  ignoreDeadLinks: true,
  rewrites: { "posts/:name.md": "blog/:name.md" },
  themeConfig: { nav: [{ text: "Gone", link: "/gone" }] },
  buildEnd: () => console.log("The build of the site ends."),
  vite: { plugins: [birchseek({ site: "https://example.com", checks: { articles: ["/blog/*"], failOn } })] },
};
