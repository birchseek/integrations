import { HtmlBasePlugin } from "@11ty/eleventy";
import birchseek from "@birchseek/eleventy-plugin";

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("file.txt");
  eleventyConfig.addPlugin(HtmlBasePlugin);
  eleventyConfig.addPlugin(birchseek, {
    site: "https://example.com",
    checks: { articles: ["/blog/*"], failOn: process.env.FAIL_ON },
  });
  return { pathPrefix: "/base/" };
}
