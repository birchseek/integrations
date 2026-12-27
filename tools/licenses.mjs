#!/usr/bin/env node
// Prints the licenses of packages and of all that they depend on, for a file next to a bundle.
//
//   node ../tools/licenses.mjs PACKAGE... > dist/licenses.txt

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const notices = new Map();

function find(name, from) {
  for (let folder = from; ; folder = dirname(folder)) {
    const candidate = join(folder, "node_modules", name);
    if (existsSync(join(candidate, "package.json"))) return candidate;
    if (folder === dirname(folder)) throw new Error(`${name} is not installed`);
  }
}

function add(name, from) {
  const folder = find(name, from);
  if (notices.has(folder)) return;
  const { version, license, dependencies = {} } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  const file = readdirSync(folder).find((entry) => /^licen[cs]e/i.test(entry));
  // Packages of types have no code in a bundle.
  if (file) notices.set(folder, `${name} ${version} (${license})\n\n${readFileSync(join(folder, file), "utf8").trim()}`);
  else if (!name.startsWith("@types/")) throw new Error(`${name} has no license file`);
  for (const dependency of Object.keys(dependencies)) add(dependency, folder);
}

for (const name of process.argv.slice(2)) add(name, process.cwd());
console.log([...notices.values()].sort().join(`\n\n${"-".repeat(80)}\n\n`));
