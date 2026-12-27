/** @import { Facts, Finding } from "../types.js" */
import { assistants } from "./assistants.js";
import { content } from "./content.js";
import { indexing } from "./indexing.js";
import { languages } from "./languages.js";
import { links } from "./links.js";
import { searchResult } from "./search-result.js";
import { sharing } from "./sharing.js";
import { structuredData } from "./structured-data.js";

/** @param {Facts} facts @returns {Finding[]} */
export const runChecks = (facts) =>
  [indexing, searchResult, content, links, assistants, sharing, structuredData, languages].flatMap(
    (check) => check(facts),
  );
