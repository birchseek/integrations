export default defineNuxtConfig({
  modules: ["@birchseek/nuxt"],
  compatibilityDate: "2025-01-01",
  app: { baseURL: process.env.BASE || "/" },
  routeRules: { "/old/**": { redirect: "/about" }, "/server": { prerender: false } },
  nitro: { prerender: { crawlLinks: true, routes: ["/"], failOnError: false } },
  birchseek: { site: "https://example.com", articles: ["/blog/*"], failOn: process.env.FAIL_ON as "error" | undefined },
});
