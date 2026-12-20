import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const v18 = css.slice(css.indexOf("v18 reel palette"));
const manifest = JSON.parse(readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));
const iconSvg = readFileSync(new URL("../public/icon.svg", import.meta.url), "utf8");
const iconJs = readFileSync(new URL("../api/icon.js", import.meta.url), "utf8");

test("v18 palette is Glacier Blue #62a7ea + Navy #0c1b48, no burgundy/cream", () => {
  assert.ok(v18.length > 3000, "v18 theme block present");
  assert.ok(v18.toLowerCase().includes("#62a7ea"));
  assert.ok(v18.toLowerCase().includes("#0c1b48"));
  assert.doesNotMatch(v18, /#790b13|#fff0dc|121,11,19|255,240,220|burgundy|cream/i);
  // glacier background, navy page text, white-tint cards, navy CTA
  assert.match(v18, /linear-gradient\(180deg,#62a7ea/);
  assert.match(v18, /--text:#0c1b48/);
  assert.match(v18, /\.card,\.kpi,\.auth-card/);
  assert.match(v18, /\.btn-primary\{border-radius:999px/);
  assert.match(v18, /background:#0c1b48;color:#ffffff/);
  assert.match(v18, /\.sidebar\{background-color:#0c1b48/);
  assert.match(v18, /\.sidebar\.glass\{background-color:#0c1b48/);
});

test("dense stars kept, white pins + navy streaks on glacier", () => {
  const v15 = css.slice(css.indexOf("v15 dense starfield"), css.indexOf("v16 phone"));
  const pins = (v15.match(/[\d.]+vw [\d.]+vh #/g) || []).length;
  assert.ok(pins >= 340, `expected 340+ pin stars, got ${pins}`);
  assert.doesNotMatch(v15, /#fff0dc/i);
  assert.match(v18, /\.shooting-star\{--star:rgba\(12,27,72/);
});

test("v16 header stacking + phone performance survive v18", () => {
  assert.match(v18, /\.bg\{z-index:-1;contain:paint\}/);
  assert.match(v18, /\.hero,\.page-head\{position:relative;z-index:1\}/);
  assert.match(v18, /--glass-blur:10px/);
  assert.match(v18, /backdrop-filter:blur\(10px\)/);
  assert.match(v18, /\.sf-mid,\.sf-bright\{animation:none;will-change:auto\}/);
  assert.match(v18, /env\(safe-area-inset-top\)/);
  assert.match(v18, /html\.anim-paused \.bg \*/);
});

test("icon + manifest are glacier/navy", () => {
  assert.equal(manifest.theme_color, "#62a7ea");
  assert.equal(manifest.background_color, "#62a7ea");
  assert.ok(manifest.icons.every((i) => !i.src.includes("burgundy")));
  assert.match(iconSvg, /#62a7ea/);
  assert.match(iconSvg, /#0c1b48/);
  assert.doesNotMatch(iconSvg, /#790b13|#fff0dc/);
  assert.match(iconJs, /let r = 98;/);
  assert.doesNotMatch(iconJs, /let r = 121;/);
});
