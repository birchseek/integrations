/** node --test tests/checks.test.mjs */
import assert from "node:assert/strict";
import test from "node:test";

await import("../birchseek/assets/js/checks.js");
const { checkHeadings, checkTitle, lostPart, numbersWithoutSource, webLink } =
  globalThis.birchseekChecks;

/** Every character is 10 px wide. */
const measure = (text) => text.length * 10;

// The same cases as the title and description checker on birchseek.com.
test("the cut", () => {
  assert.equal(lostPart("  Oak   desks ", measure, { width: 90, lines: 1 }), "");
  assert.equal(lostPart("Oak desks made to order", measure, { width: 150, lines: 1 }), "made to order");
  assert.equal(lostPart("Oak desks made to order", measure, { width: 130, lines: 2 }), "");
  assert.equal(lostPart("Oak desks made to order", measure, { width: 90, lines: 2 }), "to order");
  assert.equal(lostPart("abcdefghijkl", measure, { width: 80, lines: 1 }), "efghijkl");
});

test("a title is measured for a computer and a phone", () => {
  const result = checkTitle("x".repeat(30) + " " + "y".repeat(35), () => measure);
  assert.deepEqual(result, { width: 660, limit: 600, lostOnDesktop: "y".repeat(35), lostOnPhone: "" });
});

test("headings go down one level at a time from H2", () => {
  const list = (...levels) => levels.map((level) => ({ level, text: `h${level}` }));
  assert.deepEqual(checkHeadings(list(2, 3, 4, 2, 3)), []);
  assert.deepEqual(checkHeadings(list(3)), [{ kind: "jump", level: 3, expected: 2, text: "h3" }]);
  assert.deepEqual(checkHeadings(list(2, 4, 4)), [{ kind: "jump", level: 4, expected: 3, text: "h4" }]);
  assert.deepEqual(checkHeadings(list(1, 2)), [{ kind: "h1", level: 1, text: "h1" }]);
  assert.deepEqual(checkHeadings([]), []);
});

test("links in, links out, and links that are neither", () => {
  const site = "https://www.example.com/blog/";
  assert.deepEqual(webLink("/desks", site), { url: "https://www.example.com/desks", internal: true });
  assert.equal(webLink("http://example.com/x", site).internal, true);
  assert.equal(webLink("https://other.example/x", site).internal, false);
  for (const href of ["", "#top", "mailto:a@example.com", "tel:1", "javascript:1", "http://"]) {
    assert.equal(webLink(href, site), null, href);
  }
});

const block = (text, linked) => {
  const start = linked ? text.indexOf(linked) : 0;
  return { text, links: linked ? [{ start, end: start + linked.length }] : [] };
};
const numberCases = () => {
  assert.deepEqual(
    numbersWithoutSource(
      [block("Desks are tall. Sales grew 12.5% in a year. The survey asked 900 people.", "900 people")],
      "en-US",
    ),
    ["Sales grew 12.5% in a year."],
  );
  const flagged = (text) => numbersWithoutSource([block(text)], "en-US").length;
  assert.equal(flagged("It costs $40."), 1);
  assert.equal(flagged("The temperature was -5 degrees."), 1);
  assert.equal(flagged("Use an H2 for B2B pages and covid-19."), 0);
  assert.equal(flagged("See step 2 and Figure 3."), 0);
  assert.equal(flagged("See step 2, which takes 10 minutes."), 1);
};

test("sentences with a number and no link", numberCases);

test("the same without Intl.Segmenter", () => {
  const { Segmenter } = Intl;
  delete Intl.Segmenter;
  try {
    numberCases();
  } finally {
    Intl.Segmenter = Segmenter;
  }
});
