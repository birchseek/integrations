/** @import { Rule } from "./types.js" */

/**
 * robots.txt as a crawler reads it (RFC 9309).
 *
 * @typedef {{ agents: string[], rules: Rule[], closed: boolean }} Group
 */

/** @param {string} text @returns {Group[]} */
export function parseRobots(text) {
  /** @type {Group[]} */
  const groups = [];
  /** @type {Group} */
  let current = { agents: [], rules: [], closed: false };
  text
    .replace(/^\uFEFF+/, "")
    .split(/\r\n|\n/)
    .forEach((raw, index) => {
      const content = raw.split("#")[0].trim();
      const colon = content.indexOf(":");
      if (colon < 0) return;
      const field = content.slice(0, colon).trim().toLowerCase();
      const value = content.slice(colon + 1).trim();
      if (field === "user-agent") {
        if (current.closed) {
          groups.push(current);
          current = { agents: [], rules: [], closed: false };
        }
        // `Googlebot/2.1` names the product `Googlebot`.
        current.agents.push(value.split("/")[0].trim().toLowerCase());
      } else if (current.agents.length > 0) {
        if (field === "allow" || field === "disallow") {
          current.rules.push({ allow: field === "allow", path: value, line: index + 1 });
        } else if (field !== "crawl-delay") {
          return;
        }
        current.closed = true;
      }
    });
  if (current.agents.length > 0) groups.push(current);
  return groups;
}

/**
 * The groups that name the crawler, else the groups of the crawler that it
 * follows in place of its own, else the `*` groups. A named group never
 * inherits the `*` rules.
 *
 * @param {Group[]} groups
 * @param {{ token: string, fallsBackTo?: string }} crawler
 */
export function rulesFor(groups, { token, fallsBackTo }) {
  for (const agent of [token, fallsBackTo, "*"]) {
    const named = groups.filter((group) => agent && group.agents.includes(agent.toLowerCase()));
    if (named.length > 0) return named.flatMap((group) => group.rules);
  }
  return [];
}

/**
 * The longest matching rule wins, and `Allow` breaks a tie. No match means
 * allowed.
 *
 * @param {Rule[]} rules
 * @param {string} path
 * @returns {{ allowed: boolean, rule: Rule | null }}
 */
export function verdict(rules, path) {
  const wanted = canonical(path);
  /** @type {{ rule: Rule, length: number } | null} */
  let best = null;
  for (const rule of rules) {
    const written = canonical(rule.path);
    if (written === "" || !matches(written, wanted)) continue;
    const wins =
      !best ||
      written.length > best.length ||
      (written.length === best.length && (rule.allow || !best.rule.allow));
    if (wins) best = { rule, length: written.length };
  }
  return { allowed: best?.rule.allow ?? true, rule: best?.rule ?? null };
}

/**
 * The form in which rules and paths compare: characters outside ASCII
 * percent-encoded, an encoded unreserved character decoded, other escapes in
 * upper case.
 *
 * @param {string} path
 */
function canonical(path) {
  const encoded = path.replace(/[^\0-\x7F]+/g, (run) =>
    Array.from(new TextEncoder().encode(run), (b) => `%${b.toString(16).padStart(2, "0")}`).join(""),
  );
  return encoded.replace(/%[0-9a-f]{2}/gi, (escape) => {
    const char = String.fromCharCode(Number.parseInt(escape.slice(1), 16));
    return /[\w.~-]/.test(char) ? char : escape.toUpperCase();
  });
}

/** @param {string} rule @param {string} path */
function matches(rule, path) {
  const anchored = rule.endsWith("$");
  const parts = (anchored ? rule.slice(0, -1) : rule).split("*");
  const last = parts.length - 1;
  if (!path.startsWith(parts[0])) return false;
  if (last === 0) return !anchored || path === parts[0];
  let at = parts[0].length;
  for (const part of parts.slice(1, anchored ? last : undefined)) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return !anchored || (path.length - parts[last].length >= at && path.endsWith(parts[last]));
}
