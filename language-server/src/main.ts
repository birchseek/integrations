#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { createConnection, ProposedFeatures } from "vscode-languageserver/node";

import { serve } from "./server.ts";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
  version: string;
};

if (process.argv.includes("--version")) console.log(version);
else serve(createConnection(ProposedFeatures.all, process.stdin, process.stdout), version);
