import test from "node:test";
import assert from "node:assert/strict";
import { safeExternalUrl } from "../src/lib/safeUrl.js";
import { readFileSync } from "node:fs";

test("safeExternalUrl keeps http(s) and drops dangerous schemes", () => {
  assert.equal(safeExternalUrl("https://example.com/jobs/1"), "https://example.com/jobs/1");
  assert.equal(safeExternalUrl("http://example.com"), "http://example.com/");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "vbscript:x",
    "//evil.example", "https://user:pass@example.com", "", null, "not a url"]) {
    assert.equal(safeExternalUrl(bad), "", String(bad));
  }
});

test("security headers include HSTS and cross-origin isolation", () => {
  const v = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url)));
  const keys = Object.fromEntries(v.headers[0].headers.map((h) => [h.key, h.value]));
  assert.match(keys["Strict-Transport-Security"], /max-age=/);
  assert.equal(keys["Cross-Origin-Opener-Policy"], "same-origin");
  assert.match(keys["Content-Security-Policy"], /frame-ancestors 'none'/);
});
