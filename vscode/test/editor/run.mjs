/**
 * Runs `suite.cjs` in VS Code against the packaged extension. `VSCODE` names the program, or
 * `VSCODE_VERSION` a version to download.
 */
import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runTests } from "@vscode/test-electron";

const root = fileURLToPath(new URL("../..", import.meta.url));
const [vsix] = (await readdir(`${root}build`)).filter((file) => file.endsWith(".vsix"));
const folder = await mkdtemp(join(tmpdir(), "seo-check-"));
execFileSync("unzip", ["-q", `${root}build/${vsix}`, "-d", folder]);
try {
  await runTests({
    vscodeExecutablePath: process.env.VSCODE,
    version: process.env.VSCODE_VERSION,
    extensionDevelopmentPath: `${folder}/extension`,
    extensionTestsPath: `${root}test/editor/suite.cjs`,
    launchArgs: [`${root}test/site`, "--disable-extensions", `--user-data-dir=${folder}/user`, "--disable-gpu", "--no-sandbox"],
  });
} finally {
  await rm(folder, { recursive: true, force: true });
}
