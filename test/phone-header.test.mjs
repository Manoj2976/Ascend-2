import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/components/Layout.jsx", import.meta.url), "utf8");
const v16 = css.slice(css.indexOf("v16 phone header"));

test("star background paints behind plain header text (missing-header bug)", () => {
  assert.ok(v16.length > 500, "v16 block present");
  // Opaque fixed .bg must sit behind content, not at z-index:0 over
  // non-positioned header text.
  assert.match(v16, /\.bg\{z-index:-1/);
  assert.match(v16, /\.main\{position:relative;z-index:1\}/);
  assert.match(v16, /\.hero,\.page-head\{position:relative;z-index:1\}/);
});

test("phone top safe-area padding for notch/status bar", () => {
  assert.match(v16, /\.main\{padding-top:calc\(20px \+ env\(safe-area-inset-top\)\)\}/);
  assert.match(v16, /\.auth-wrap\{padding-top:calc\(24px \+ env\(safe-area-inset-top\)\)\}/);
});

test("phone performance: lighter blur, no twinkle repaint, paused when hidden", () => {
  const phone = v16.slice(v16.indexOf("@media(max-width:760px)"));
  assert.match(phone, /--glass-blur:10px/);
  assert.match(phone, /backdrop-filter:blur\(10px\) saturate\(130%\)/);
  assert.match(phone, /\.sf-mid,\.sf-bright\{animation:none/);
  assert.match(v16, /html\.anim-paused \.bg \*/);
  assert.match(layout, /visibilitychange/);
  assert.match(layout, /anim-paused/);
  // fixed-attachment body background repaints on mobile scroll
  assert.match(v16, /body\{background-attachment:scroll\}/);
});
