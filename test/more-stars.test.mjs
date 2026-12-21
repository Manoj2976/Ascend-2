import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/components/Layout.jsx", import.meta.url), "utf8");
const v22 = css.slice(css.indexOf("v22 more stars"));

test("more stars: 700+ pin stars across 5 layers, 20 streaks", () => {
  assert.ok(v22.length > 5000, "v22 block present");
  const pins = (css.match(/[\d.]+vw [\d.]+vh #/g) || []).length;
  assert.ok(pins >= 700, `expected 700+ pin stars, got ${pins}`);
  for (const cls of ["sf-far", "sf-dust", "sf-mid", "sf-spark", "sf-bright"])
    assert.ok(layout.includes(`starfield ${cls}`), `layer ${cls} rendered`);
  assert.equal((layout.match(/shooting-star ss/g) || []).length, 20);
});

test("new layers are static (no animation) so phone scroll cost is unchanged", () => {
  assert.match(v22, /\.sf-dust\{width:1px;height:1px;opacity:\.85;box-shadow:/);
  assert.match(v22, /\.sf-spark\{width:2px;height:2px;opacity:\.95;box-shadow:/);
  assert.doesNotMatch(v22, /\.sf-(dust|spark)\{[^}]*animation/);
  // extra streaks off on phones; reduced motion stills all streaks
  assert.match(v22, /@media\(max-width:640px\)\{[\s\S]*?\.ss13,\.ss14,\.ss15,\.ss16\{display:none\}/);
  assert.match(v22, /@media\(prefers-reduced-motion:reduce\)\{\s*\.shooting-star\{display:none;animation:none\}/);
});
