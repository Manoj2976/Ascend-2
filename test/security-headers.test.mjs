import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

function headersFor(source) {
  const entry = (vercel.headers || []).find((h) => h.source === source);
  assert.ok(entry, `vercel.json has a headers entry for ${source}`);
  return Object.fromEntries(entry.headers.map((h) => [h.key.toLowerCase(), h.value]));
}

test("security headers apply to all routes", () => {
  const headers = headersFor("/(.*)");
  assert.equal(headers["x-frame-options"], "DENY");
  assert.equal(headers["x-content-type-options"], "nosniff");
  assert.equal(headers["referrer-policy"], "strict-origin-when-cross-origin");
  for (const feature of ["camera=()", "microphone=()", "geolocation=()", "payment=()"]) {
    assert.ok(headers["permissions-policy"].includes(feature), `Permissions-Policy restricts ${feature}`);
  }
});

test("CSP locks down framing/objects but allows the app and its API", () => {
  const csp = headersFor("/(.*)")["content-security-policy"];
  assert.ok(csp, "Content-Security-Policy is set");
  for (const directive of [
    "default-src 'self'",
    "script-src 'self'",
    // React style={{}} attributes need inline styles; scripts stay strict.
    "style-src 'self' 'unsafe-inline'",
    // CSS data: SVG chevron + same-origin icons.
    "img-src 'self' data:",
    // Backend API (fetch) and same-origin service worker / manifest.
    "connect-src 'self' https://ascend-1-vyr0.onrender.com",
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ]) {
    assert.ok(csp.includes(directive), `CSP contains: ${directive}`);
  }
  assert.ok(!csp.includes("'unsafe-eval'"), "CSP does not allow unsafe-eval");
  assert.ok(!/script-src[^;]*'unsafe-inline'/.test(csp), "CSP does not allow inline scripts");
});

test("service worker cache header and SPA rewrite are preserved", () => {
  assert.equal(headersFor("/sw.js")["cache-control"], "no-cache, no-store, must-revalidate");
  assert.equal(headersFor("/index.html")["cache-control"], "no-cache, must-revalidate");
  assert.equal(headersFor("/assets/(.*)")["cache-control"], "public, max-age=31536000, immutable");
  assert.deepEqual(vercel.rewrites, [
    { source: "/((?!api/).*)", destination: "/index.html" },
  ]);
});
