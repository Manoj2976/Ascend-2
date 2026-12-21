import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const tt = readFileSync(new URL("../src/pages/Timetable.jsx", import.meta.url), "utf8");

// Manoj 2026-12-21: clicking a timetable day other than today showed white
// station cards with text hidden. content-visibility:auto on the station
// <button> let real-phone browsers paint the white background while keeping
// contents skipped after a day switch.
test("station cards never skip their contents (no white blank cards)", () => {
  assert.doesNotMatch(css, /\.ttr-station\{[^}]*content-visibility:auto/);
  assert.match(css, /\.ttr-station\{content-visibility:visible/);
});

test("day route remounts per day so stations repaint on switch", () => {
  assert.match(tt, /<DayRoute key=\{day\}/);
});

test("station text stays navy on white (readable every day)", () => {
  assert.match(css, /\.ttr-station\{background:linear-gradient\(160deg,#ffffff[^}]*color:#0c1b48/);
});

test("selected day stays navy while hovered (sticky touch-hover bug)", () => {
  // .ttx-strip button:hover white tied .on specificity and came later:
  // tapped day = white text on white background.
  assert.match(css, /\.ttx-strip button\.on:hover[^{]*\{background:#0c1b48;color:#ffffff\}/);
  assert.match(css, /@media\(hover:none\)\{[\s\S]*?\.ttx-strip button\.on:hover\{background:#0c1b48/);
});
