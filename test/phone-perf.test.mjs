import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
const ui = readFileSync(new URL("../src/lib/ui.jsx", import.meta.url), "utf8");
const store = readFileSync(new URL("../src/lib/store.jsx", import.meta.url), "utf8");
const v20 = css.slice(css.indexOf("v20 phone lag-free"));

test("phone: no backdrop-blur under opaque surfaces (main lag source)", () => {
  assert.ok(v20.length > 500, "v20 block present");
  assert.match(v20, /@media\(max-width:760px\)/);
  assert.match(v20, /backdrop-filter:none!important/);
  assert.match(v20, /\.card[^{]*\{[^}]*box-shadow:0 1px 0[^}]*0 10px 24px/);
  assert.match(v20, /content-visibility:auto/);
  assert.match(v20, /page-in-phone/);
});

test("phone comfort: 16px inputs (no iOS zoom), tap rules, safe-area tab bar", () => {
  assert.match(v20, /\.input[^{]*\{font-size:16px\}/);
  assert.match(css, /touch-action:manipulation/);
  assert.match(css, /-webkit-tap-highlight-color:transparent/);
  assert.match(v20, /env\(safe-area-inset-bottom\)/);
});

test("initial bundle: modals lazy, shell does not re-render on store edits", () => {
  assert.match(app, /const TaskModal = lazy/);
  assert.match(app, /const FoodModal = lazy/);
  assert.match(app, /function ThemeSync\(\)/);
  assert.doesNotMatch(app, /function Shell\(\) \{\n  const \{ state \}/);
});

test("clock publishes once a minute; persistence debounced with hide flush", () => {
  assert.match(ui, /next\.getMinutes\(\) === prev\.getMinutes\(\)/);
  assert.match(store, /setTimeout\(write, 250\)/);
  assert.match(store, /pagehide/);
});
