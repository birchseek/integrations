/** Draws the toolbar and store icons from `store/brand/icon.svg`. */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const svg = await readFile(`${root}store/brand/icon.svg`, "utf8");

/** Each store wants the 128 px icon to have 16 px of empty space around it. */
const ICONS = [
  { path: "src/icons/16.png", size: 16, margin: 0 },
  { path: "src/icons/32.png", size: 32, margin: 0 },
  { path: "src/icons/48.png", size: 48, margin: 0 },
  { path: "src/icons/128.png", size: 128, margin: 16 },
  { path: "store/images/icon-128.png", size: 128, margin: 16 },
  { path: "store/images/logo-300.png", size: 300, margin: 0 },
];

const browser = await chromium.launch();
for (const { path, size, margin } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<style>body{margin:${margin}px}svg{display:block;width:${size - 2 * margin}px;height:auto}</style>${svg}`,
  );
  await page.screenshot({ path: root + path, omitBackground: true });
  await page.close();
}
await browser.close();
