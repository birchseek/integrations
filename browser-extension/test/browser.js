/**
 * The browser under test. `FIREFOX` and `GECKODRIVER`, or `CHROME`, name the
 * programs. Without them it is Playwright's Chromium.
 */
import * as chromium from "./chromium.js";
import * as firefox from "./firefox.js";

const { FIREFOX, GECKODRIVER = "geckodriver", CHROME } = process.env;

export const isFirefox = Boolean(FIREFOX);
export const launch = () =>
  FIREFOX ? firefox.launch(FIREFOX, GECKODRIVER) : chromium.launch(CHROME ? { executablePath: CHROME } : {});
