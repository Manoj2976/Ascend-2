import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/components/Layout.jsx", import.meta.url), "utf8");
const v23 = css.slice(css.indexOf("v23 white lightning"));

test("white lightning: 20 bright white streaks, forked tail, glowing head", () => {
  assert.ok(v23.length > 2000, "v23 block present");
  assert.equal((layout.match(/shooting-star ss/g) || []).length, 20);
  // pure white core (not the old navy-tinted hairline)
  assert.match(v23, /\.shooting-star\{--star:#ffffff;--star-core:#ffffff;height:3px/);
  assert.match(v23, /#ffffff 88%,#ffffff 100%\)\}/);
  assert.doesNotMatch(v23, /--star:rgba\(12,27,72/);
  // forked branch + glowing white head
  assert.match(v23, /\.shooting-star::before\{[^}]*rotate\(8deg\)/);
  assert.match(v23, /\.shooting-star::after\{width:6px;height:6px;[^}]*0 0 7px 2px rgba\(255,255,255,\.92\)/);
  // longer streaks than before (was 90–185px)
  const lens = [...v23.matchAll(/--len:(\d+)px/g)].map((m) => Number(m[1]));
  assert.ok(Math.max(...lens) >= 300, `longest streak ${Math.max(...lens)}px`);
  assert.ok(lens.filter((l) => l >= 200).length >= 12, "most streaks 200px+");
});

test("more frequent: short cycles, longer visible window, flicker", () => {
  const durs = [...v23.matchAll(/--dur:([\d.]+)s/g)].map((m) => Number(m[1]));
  assert.equal(durs.length, 20);
  assert.ok(Math.max(...durs) <= 7.8, `slowest cycle ${Math.max(...durs)}s`);
  // visible ~3%–38% of each cycle with an electric flicker
  assert.match(v23, /@keyframes shooting-star\{[\s\S]*?3%\{opacity:1\}[\s\S]*?11%\{opacity:\.84\}[\s\S]*?38%,100%\{opacity:0/);
});

test("phone keeps 8 streaks, cheap glow, reduced motion stills all", () => {
  const phone = v23.slice(v23.indexOf("@media(max-width:640px)"));
  // 12 hidden + 8 shown on phones
  assert.match(phone, /\.ss3,\.ss5,\.ss6,\.ss8,\.ss10,\.ss12,\.ss13,\.ss14,\.ss15,\.ss16,\.ss18,\.ss20\{display:none\}/);
  assert.match(phone, /\.ss1,\.ss2,\.ss4,\.ss7,\.ss9,\.ss11,\.ss17,\.ss19\{display:block;will-change:auto/);
  // no filter in the lightning layer; backdrop blur removed (invisible
  // under opaque surfaces, was re-blurring every card per streak frame)
  assert.doesNotMatch(v23, /(?<!backdrop-)filter:/);
  assert.match(v23, /backdrop-filter:none!important/);
  // pin layers static on every device (twinkle repaint killed fps)
  assert.match(v23, /\.sf-mid,\.sf-bright\{animation:none;will-change:auto\}/);
  assert.match(v23, /@media\(prefers-reduced-motion:reduce\)\{\s*\.shooting-star\{display:none;animation:none\}/);
  // hidden-app pause still covers the background children
  assert.match(css, /html\.anim-paused \.bg \*/);
});
