/** @import { Facts, Finding } from "../types.js" */
import { count } from "../words.js";

const IDENTITY =
  /^(Organization|Corporation|OnlineStore|Store|ProfessionalService|NewsMediaOrganization|EducationalOrganization|Person|SoftwareApplication|WebApplication|.*Business)$/;

/** @param {Facts} facts @returns {Finding[]} */
export function structuredData({ page: { jsonLd }, url }) {
  if (jsonLd.length === 0) {
    return [
      {
        id: "structured_data",
        level: "advice",
        text: "The page has no structured data, so machines have to guess facts such as the author, the product and the price: add JSON-LD to the head.",
      },
    ];
  }
  /** @type {Finding[]} */
  const found = [];
  const broken = jsonLd.filter((block) => block.error);
  if (broken.length > 0) {
    found.push({
      id: "structured_data",
      level: "problem",
      text: `${broken.length} of ${count(jsonLd.length, "block")} of structured data ${broken.length === 1 ? "has" : "have"} an error, and machines ignore a block that they cannot parse: correct the JSON at the place named here.`,
      items: broken.map((block) => `${block.error}, in ${block.start}`),
    });
  }
  const noContext = jsonLd.filter((block) => !block.error && !block.hasContext);
  if (noContext.length > 0) {
    found.push({
      id: "structured_data_context",
      level: "problem",
      text: `${count(noContext.length, "block")} of structured data ${noContext.length === 1 ? "does" : "do"} not name a vocabulary, so machines cannot read the types: add the @context line.`,
      items: noContext.map((block) => block.start),
      code: '"@context": "https://schema.org",',
    });
  }
  const isHome = url.pathname === "/";
  if (isHome && broken.length === 0 && !jsonLd.some((block) => block.types.some((type) => IDENTITY.test(type)))) {
    found.push({
      id: "site_identity",
      level: "advice",
      text: "Structured data does not say who you are, and Google and AI assistants connect your name, logo and profiles through it: add an Organization to the home page.",
    });
  }
  return found;
}
