/**
 * Makes the store images: the popup of the built extension, opened with a
 * click on its icon, over the sample shop in `store/demo`, and the tiles.
 */
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch } from "../test/chromium.js";
import { until } from "../test/until.js";

const store = fileURLToPath(new URL("../store/", import.meta.url));
const SHOP = "https://northfield.example";

/** A drawing of a desk, in place of a photo. @param {string} wall @param {string} wood */
const drawing = (wall, wood) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630"><rect width="1200" height="630" fill="${wall}"/><rect y="520" width="1200" height="110" fill="#d9cdbb"/><g fill="${wood}"><rect x="260" y="270" width="680" height="34" rx="6"/><rect x="340" y="304" width="34" height="236"/><rect x="826" y="304" width="34" height="236"/></g><rect x="500" y="130" width="220" height="130" rx="8" fill="#3c4a42"/><rect x="596" y="258" width="28" height="14" fill="#3c4a42"/></svg>`;

/** @type {Record<string, { contentType: string, body: string }>} */
const FILES = {
  "/desks/oak": { contentType: "text/html", body: await readFile(`${store}demo/desk.html`, "utf8") },
  "/robots.txt": { contentType: "text/plain", body: "User-agent: OAI-SearchBot\nUser-agent: GPTBot\nDisallow: /\n" },
  "/desk.svg": { contentType: "image/svg+xml", body: drawing("#e6ebe4", "#b98a56") },
  "/top.svg": { contentType: "image/svg+xml", body: drawing("#efe6d8", "#a97a48") },
  "/leg.svg": { contentType: "image/svg+xml", body: drawing("#dfe6ea", "#c79a66") },
  "/share.svg": { contentType: "image/svg+xml", body: drawing("#e6ebe4", "#b98a56") },
};
for (const path of ["/", "/desks", "/chairs", "/lamps"]) FILES[path] = { contentType: "text/html", body: "<title>Northfield</title>" };

/** @param {string} title */
const open = (title) => `for (const d of document.querySelectorAll("#report > details")) if (d.querySelector("h2").textContent === "${title}") { d.open = true; d.scrollIntoView(); }`;

/** The shop runs here, and the browser takes its name for this address. */
const keys = await mkdtemp(join(tmpdir(), "shop-"));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=northfield.example", "-keyout", `${keys}/key`, "-out", `${keys}/cert`], { stdio: "ignore" });
const server = createServer({ key: await readFile(`${keys}/key`), cert: await readFile(`${keys}/cert`) }, (request, response) => {
  const file = FILES[request.url ?? ""];
  response.writeHead(file ? 200 : 404, { "content-type": file?.contentType ?? "text/plain" });
  response.end(file?.body);
});
await rm(keys, { recursive: true });
await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());

const SHOTS = [
  { name: "1-findings", scheme: "light", script: "" },
  { name: "2-search-result", scheme: "light", script: open("Shared link") + open("Search result") },
  { name: "3-broken-links", scheme: "light", script: `${open("Links")} document.querySelector(".link-check button").click()`, ready: "document.querySelector('.link-check [role=status]').textContent.includes('checked')", then: "scrollTo(0, 0)" },
  { name: "4-ai-crawlers", scheme: "light", script: open("AI crawlers") },
  { name: "5-without-scripts", scheme: "dark", script: open("Headings") + open("Text without scripts") },
];

for (const { name, scheme, script, ready, then } of SHOTS) {
  const browser = await launch(
    { viewport: { width: 1280, height: 800 }, colorScheme: scheme },
    [`--host-resolver-rules=MAP northfield.example 127.0.0.1:${port}`, "--ignore-certificate-errors"],
  );
  const popup = await browser.open(`${SHOP}/desks/oak`, 300);
  await popup.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  await popup.result();
  if (script) await popup.evaluate(`{ ${script} }`);
  if (ready) await until(() => popup.evaluate(ready));
  if (then) await popup.evaluate(then);
  await popup.evaluate("new Promise((resolve) => setTimeout(resolve, 500))");
  const shot = await popup.send("Page.captureScreenshot", { format: "png" });
  const page = await browser.context.newPage();
  const behind = await popup.page.screenshot();
  await page.setContent(
    `<style>body{margin:0;background:url(data:image/png;base64,${behind.toString("base64")})}img{position:fixed;top:12px;right:24px;border-radius:10px;box-shadow:0 6px 32px #0005}</style><img src="data:image/png;base64,${shot.data}">`,
  );
  await page.screenshot({ path: `${store}images/screenshot-${name}-1280x800.png` });

  if (name === "1-findings") await tiles(page);
  await browser.close();
}

server.close();

/** @param {import("playwright").Page} page */
async function tiles(page) {
  const icon = (await readFile(`${store}brand/icon.svg`, "utf8")).replace(/<rect width="32" height="32"[^>]*>/, "");
  const font = await readFile(`${store}brand/basteleur-moonlight.woff2`, "base64");
  for (const { width, height } of [{ width: 440, height: 280 }, { width: 1400, height: 560 }]) {
    const unit = height / 280;
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>
      @font-face{font-family:Brand;src:url(data:font/woff2;base64,${font})}
      body{margin:0;height:${height}px;display:grid;place-content:center;justify-items:center;background:#2c6e49;color:#eedbbd;font:${34 * unit}px Brand}
      svg{width:${150 * unit}px;height:auto}</style>${icon}<div>BirchSeek SEO Check</div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${store}images/tile-${width}x${height}.png` });
  }
}
