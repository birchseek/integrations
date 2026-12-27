/**
 * Takes the store images in a real VS Code: `VSCODE=/path/to/code node scripts/screenshots.mjs`.
 * Needs `playwright` on the machine, which is not a dependency of this folder.
 */
import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { _electron } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const code = process.env.VSCODE;
const [vsix] = (await readdir(`${root}build`)).filter((file) => file.endsWith(".vsix"));
const folder = await mkdtemp(join(tmpdir(), "seo-shots-"));
const flags = [`--user-data-dir=${folder}/user`, `--extensions-dir=${folder}/extensions`];
await mkdir(`${folder}/user/User`, { recursive: true });
await writeFile(
  `${folder}/user/User/settings.json`,
  JSON.stringify({
    "workbench.startupEditor": "none",
    "workbench.colorTheme": "Default Light Modern",
    "workbench.secondarySideBar.defaultVisibility": "hidden",
    "chat.disableAIFeatures": true,
    "security.workspace.trust.enabled": false,
    "telemetry.telemetryLevel": "off",
    "update.mode": "none",
    "window.commandCenter": false,
    "editor.minimap.enabled": false,
    "editor.wordWrap": "on",
    "editor.fontSize": 14,
  }),
);
await cp(`${root}test/site`, `${folder}/site`, { recursive: true });
execFileSync(join(code, "../bin/code"), [...flags, "--install-extension", `${root}build/${vsix}`], { stdio: "inherit" });

const app = await _electron.launch({
  executablePath: code,
  args: [...flags, "--no-sandbox", "--disable-gpu", "--skip-welcome", `${folder}/site`, `${folder}/site/content/blog/desk-height.md`],
});
const window = await app.firstWindow();
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 800));
await window.locator('[id="birchseek.seo-check.birchseekSeo.count"]').waitFor({ timeout: 25_000 });
await window.locator('[id="birchseek.seo-check.birchseekSeo.count"]').click();
await window.waitForTimeout(1500);
await window.screenshot({ path: `${root}store/images/screenshot-1-problems.png` });
await window.locator(".view-line", { hasText: "What most people" }).click();
await window.keyboard.press("Control+.");
await window.waitForTimeout(1200);
await window.screenshot({ path: `${root}store/images/screenshot-2-quick-fix.png` });
await app.close();
await rm(folder, { recursive: true, force: true });
