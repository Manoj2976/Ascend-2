import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import handler, { renderIconPng } from "../api/icon.js";

const manifest = JSON.parse(
  readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8")
);
const indexHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("manifest offers PNG 192/512 + maskable icons for Chrome install", () => {
  const png = manifest.icons.filter((i) => i.type === "image/png");
  assert.ok(png.some((i) => i.sizes === "192x192" && i.purpose === "any"));
  assert.ok(png.some((i) => i.sizes === "512x512" && i.purpose === "any"));
  assert.ok(png.some((i) => i.sizes === "512x512" && i.purpose === "maskable"));
  for (const icon of png) assert.match(icon.src, /^\/api\/icon\?size=\d+&v=/);
  assert.equal(manifest.theme_color, "#62a7ea");
});

test("apple-touch-icon points at the generated PNG", () => {
  assert.match(
    indexHtml,
    /rel="apple-touch-icon"[^>]*href="\/api\/icon\?size=180&v=/
  );
});

test("rendered icons are valid PNGs at the exact size, glacier themed", () => {
  for (const size of [180, 192, 512]) {
    const png = renderIconPng(size);
    assert.deepEqual(
      [...png.subarray(0, 8)],
      [137, 80, 78, 71, 13, 10, 26, 10],
      "PNG signature"
    );
    assert.equal(png.readUInt32BE(16), size, "IHDR width");
    assert.equal(png.readUInt32BE(20), size, "IHDR height");
    assert.ok(png.length > 3000 && png.length < 120000, `size ${png.length}`);
  }
});

test("icon handler serves image/png and rejects unknown sizes", () => {
  const run = (url) => {
    const res = {
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      end(body) {
        this.body = body;
      },
    };
    handler({ url, method: "GET" }, res);
    return res;
  };
  const ok = run("/api/icon?size=192&v=shooting-stars");
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.headers["Content-Type"], "image/png");
  assert.equal(ok.body.length, Number(ok.headers["Content-Length"]));
  assert.equal(run("/api/icon?size=999").statusCode, 400);
});
