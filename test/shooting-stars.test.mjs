import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/components/Layout.jsx", import.meta.url), "utf8");
const v14 = css.slice(css.indexOf("v14 reel #14"));

test("background renders many shooting stars behind content", () => {
  assert.equal((layout.match(/shooting-star ss/g) || []).length, 20);
  assert.equal((layout.match(/starfield sf-/g) || []).length, 5);
  assert.match(css, /\.bg \{[^}]*position: fixed;[^}]*z-index: 0;[^}]*overflow: hidden;[^}]*pointer-events: none;/);
  assert.match(v14, /\.shooting-star\{[^}]*height:1\.5px/);
});

test("reel #14 palette: near-black blue, indigo glow, white text/CTA, no green", () => {
  assert.ok(v14.length > 1000, "v14 theme block present");
  for (const hex of ["#03050a", "#070a12", "#211b4e", "#2b2364", "#969db3", "#a8aec2", "#f7f7f7", "#090909", "#d9deea"])
    assert.ok(v14.toLowerCase().includes(hex), `palette includes ${hex}`);
  assert.doesNotMatch(v14, /#69d68f|#7ede9b|#8fe3ae|#7fd8b2|#0f7a45|#05331f|mint/i);
  assert.match(v14, /--text:#ffffff/);
  assert.match(v14, /\.btn-primary\{border-radius:999px/);
  // red survives only as the semantic error colour
  assert.match(v14, /--red:#ff453a/);
});

test("pin stars, horizon glow and upper-right to lower-left streaks", () => {
  assert.match(v14, /\.bg::before\{[^}]*radial-gradient\(1\.5px 1\.5px/);
  assert.match(v14, /\.bg::after\{[^}]*rgba\(43,35,100/);
  assert.match(v14, /@keyframes shooting-star\{[\s\S]*?transform:rotate\(148deg\) translate3d/);
});

test("reduced motion disables shooting stars and phones show fewer", () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.shooting-star \{ display: none; animation: none; \}/);
  assert.match(css, /@media \(max-width: 640px\) \{\s*\.ss3, \.ss5, \.ss6 \{ display: none; \}/);
  assert.match(v14, /@media\(prefers-reduced-motion:reduce\)\{\s*\.shooting-star\{display:none;animation:none\}/);
});

test("dense starfield: 340+ pin stars, twinkle, frequent streaks", () => {
  const v15 = css.slice(css.indexOf("v15 dense starfield"), css.indexOf("v16 phone header"));
  assert.ok(v15.length > 5000, "v15 dense block present");
  const pins = (v15.match(/[\d.]+vw [\d.]+vh #/g) || []).length;
  assert.ok(pins >= 340, `expected 340+ pin stars, got ${pins}`);
  for (const cls of [".sf-far{width:1px", ".sf-mid{width:1.5px", ".sf-bright{width:2.5px"])
    assert.ok(v15.includes(cls), `layer ${cls}`);
  assert.match(v15, /@keyframes star-twinkle\{from\{opacity:\.55\}to\{opacity:1\}\}/);
  assert.match(v15, /\.ss12\{[^}]*--dur:8\.2s/);
  // every streak cycles in 10.5s or less, so passes are frequent
  const durs = [...v15.matchAll(/--dur:([\d.]+)s/g)].map((m) => Number(m[1]));
  assert.equal(durs.length, 12);
  assert.ok(Math.max(...durs) <= 10.5, `slowest streak ${Math.max(...durs)}s`);
  assert.match(v15, /22%\{opacity:\.95\}/);
  // phones keep a subset of streaks; reduced motion stills everything
  assert.match(v15, /@media\(max-width:640px\)\{[\s\S]*?\.ss3,\.ss5,\.ss6,\.ss8,\.ss10,\.ss12\{display:none\}/);
  assert.match(v15, /@media\(prefers-reduced-motion:reduce\)\{[\s\S]*?\.sf-mid,\.sf-bright\{animation:none\}/);
  assert.doesNotMatch(v15, /mint|#69d68f|#0f7a45/i);
});
