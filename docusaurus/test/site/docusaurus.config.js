module.exports = {
  title: "Northfield Desk",
  url: "https://example.com",
  baseUrl: "/base/",
  onBrokenLinks: "ignore",
  i18n: { defaultLocale: "en", locales: ["en", "fr"] },
  presets: [["classic", { docs: { sidebarPath: undefined }, blog: false }]],
  plugins: [["@birchseek/docusaurus-plugin", { articles: ["/docs/*"], failOn: process.env.FAIL_ON }]],
  themeConfig: { navbar: { items: [{ type: "localeDropdown", position: "right" }, { to: "/gone", label: "Gone" }] } },
};
