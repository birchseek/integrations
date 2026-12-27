/**
 * Opens the popup on public pages and prints what it found. The browser is
 * the one that `test/browser.js` names. `node scripts/check-pages.mjs URL...`
 */
import { launch } from "../test/browser.js";

const args = process.argv.slice(2);
const browser = await launch();
console.log(browser.version);
for (const url of args) {
  try {
    const popup = await browser.open(url, 2_500);
    const status = await popup.result();
    const text = await popup.evaluate(
      "[...document.querySelectorAll('.findings > ul > li p')].map((p) => '  ' + p.textContent).concat([...document.querySelectorAll('#report > details > summary')].map((s) => '    ' + [...s.children].map((c) => c.textContent).join(': '))).join('\\n')",
    );
    console.log(`${url}\n  ${status}\n${text}`);
    await popup.close();
  } catch (error) {
    console.log(`${url}\n  FAILED ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  }
}
await browser.close();
