import assert from "node:assert/strict";
import { test } from "node:test";

import { fit, measureAt } from "../src/width.ts";

const measure = (text: string) => text.length * 10;
const one = (width: number, lines = 1) => ({ size: 0, width, lines });

test("cuts at a word, with room for the dots", () => {
  assert.deepEqual(fit("  Oak   desks ", one(90), measure), { shown: "Oak desks", lost: "" });
  assert.deepEqual(fit("Oak desks made to order", one(150), measure), {
    shown: "Oak desks ...",
    lost: "made to order",
  });
  assert.equal(fit("Oak desks made to order", one(130, 2), measure).lost, "");
  assert.deepEqual(fit("Oak desks made to order", one(90, 2), measure), {
    shown: "Oak desks made ...",
    lost: "to order",
  });
  assert.deepEqual(fit("abcdefghijkl", one(80), measure), { shown: "abcd ...", lost: "efghijkl" });
});

// The widths that Chromium's canvas gives for 20px Arial.
const CHROMIUM: [string, number][] = [
  ["How to choose a standing desk for a small room",426.88],
  ["AVATAR Tokyo: 11 Ways To Win | Acme",352.69],
  ["Files, flights & offices: 100% official",311.63],
  ["Größe und Fußball – Übersicht für Anfänger",390.19],
  ["Çà et là: l’été à “Paris”",197.85],
  ["Žluťoučký kůň příliš",173.12],
  ["Как выбрать стол для работы",274.97],
  ["Πώς να επιλέξετε γραφείο",229.08],
  ["WWW iii LLT PA. Yes, Ty Wo",255.97],
  ["$1,299.00 — 38% of teams",242.37],
  ["How to cite sources in a blog post with markdown links",483.54],
];

test("measures as a browser does", () => {
  for (const [text, width] of CHROMIUM) {
    assert.ok(Math.abs(measureAt(20)(text) - width) < 0.01, `${text}: ${measureAt(20)(text)}, ${width}`);
  }
});

test("measures other scripts", () => {
  assert.equal(measureAt(20)("東京"), 40);
  assert.equal(measureAt(20)("e\u0301"), measureAt(20)("é"));
});
