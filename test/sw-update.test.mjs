import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");

test("service worker is versioned and takes over immediately", () => {
  assert.match(sw, /SW_VERSION = "/);
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /caches\.delete/);
});

test("navigations are network-first, hashed assets cache-first", () => {
  assert.match(sw, /request\.mode === "navigate"/);
  assert.match(sw, /cache: "no-cache"/);
  assert.match(sw, /pathname\.startsWith\("\/assets\/"\)/);
  assert.match(sw, /pathname\.startsWith\("\/api\/"\)/);
});

test("app checks for SW updates on resume and reloads on takeover", () => {
  assert.match(main, /updateViaCache: "none"/);
  assert.match(main, /registration\.update\(\)/);
  assert.match(main, /visibilitychange/);
  assert.match(main, /controllerchange/);
});
