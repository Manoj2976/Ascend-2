import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const dash = readFileSync(new URL("../src/pages/Dashboard.jsx", import.meta.url), "utf8");
test("polish: meta + preview image", () => {
  for (const s of ['property="og:title"','property="og:image"','name="twitter:card"','name="description"','/api/icon?size=512']) assert.ok(html.includes(s), s);
});
test("polish: svh, no sideways scroll, button nowrap, focus ring", () => {
  for (const s of ["100svh","overflow-x:hidden","white-space:nowrap",":focus-visible{outline:3px"]) assert.ok(css.includes(s), s);
});
test("polish: slashed zero, eased gradients, tinted shadows, hanging quotes", () => {
  for (const s of ["slashed-zero","--shadow-tint","hanging-punctuation","#74b3ee 26%"]) assert.ok(css.includes(s), s);
});
test("polish: urgency in words + transform bars", () => {
  assert.ok(dash.includes("Overdue — needs attention"));
  assert.ok(css.includes(".bar-fill{width:100%;transform-origin:left"));
  assert.ok(css.includes(".badge-miss::before"));
});
