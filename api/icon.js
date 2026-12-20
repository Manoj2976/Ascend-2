// Ascend PWA icon, rendered as a real PNG at request time.
//
// Why: Chrome on Android builds the installed app (WebAPK) icon from PNG
// icons in the manifest (192px + 512px, maskable). An SVG-only manifest
// leaves the old installed icon in place, and binary PNGs cannot be pushed
// through the GitHub connector. This function draws the dark Shooting
// Stars icon (near-black blue, indigo glow, pin stars, white A) with a
// tiny built-in PNG encoder — no dependencies, free on Vercel.

import { deflateSync } from "node:zlib";

const SIZES = new Set([180, 192, 512]);
const cache = new Map();

// --- tiny PNG encoder (RGB, filter-none rows) ---
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const stride = size * 3;
  const raw = Buffer.alloc(size * (stride + 1));
  for (let y = 0; y < size; y++)
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- drawing (512-space design, supersampled 2x for anti-aliasing) ---
function inPolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

// Deterministic pin stars so every render is identical.
const STARS = (() => {
  let seed = 20261220;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: 110 }, () => ({
    x: rand() * 512,
    y: rand() * 512,
    r: 0.8 + rand() * 1.9,
    a: 0.35 + rand() * 0.65,
  }));
})();

// Bold A kept inside the maskable safe zone (central 80%).
const A = [
  [141, 392],
  [256, 142],
  [371, 392],
  [295, 392],
  [256, 295],
  [217, 392],
];
const CHEVRON = [
  [198, 328],
  [256, 284],
  [314, 328],
  [289, 357],
  [256, 332],
  [223, 357],
];

function pixel(x, y) {
  // Diagonal near-black blue gradient (#11142a -> #03050a).
  const t = (x + y) / 1024;
  let r = 17 + (3 - 17) * t;
  let g = 20 + (5 - 20) * t;
  let b = 42 + (10 - 42) * t;
  // Indigo-violet glow rising from bottom centre (planetary horizon).
  const dx = (x - 256) / 330;
  const dy = (y - 560) / 300;
  const glow = Math.max(0, 1 - (dx * dx + dy * dy));
  const ga = glow * glow * 0.85;
  r += (43 - r) * ga;
  g += (35 - g) * ga;
  b += (100 - b) * ga;
  // Pin stars.
  for (const s of STARS) {
    const ddx = x - s.x;
    const ddy = y - s.y;
    if (ddx * ddx + ddy * ddy < s.r * s.r) {
      r += (255 - r) * s.a;
      g += (255 - g) * s.a;
      b += (255 - b) * s.a;
    }
  }
  // One thin shooting-star streak, upper-right to lower-left.
  const sx = 452;
  const sy = 74;
  const ex = 300;
  const ey = 168;
  const vx = ex - sx;
  const vy = ey - sy;
  const tt = Math.max(
    0,
    Math.min(1, ((x - sx) * vx + (y - sy) * vy) / (vx * vx + vy * vy))
  );
  const px = sx + vx * tt;
  const py = sy + vy * tt;
  const dist = Math.hypot(x - px, y - py);
  if (dist < 2.2) {
    const a = (1 - dist / 2.2) * (0.25 + 0.75 * tt);
    r += (235 - r) * a;
    g += (240 - g) * a;
    b += (255 - b) * a;
  }
  // White A + lavender chevron.
  if (inPolygon(x, y, A)) {
    r = 255;
    g = 255;
    b = 255;
  }
  if (inPolygon(x, y, CHEVRON)) {
    r = 139;
    g = 147;
    b = 232;
  }
  return [r, g, b];
}

export function renderIconPng(size) {
  if (cache.has(size)) return cache.get(size);
  const ss = 2;
  const hi = size * ss;
  const scale = 512 / hi;
  const rgb = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let oy = 0; oy < ss; oy++)
        for (let ox = 0; ox < ss; ox++) {
          const [pr, pg, pb] = pixel(
            (x * ss + ox + 0.5) * scale,
            (y * ss + oy + 0.5) * scale
          );
          r += pr;
          g += pg;
          b += pb;
        }
      const i = (y * size + x) * 3;
      rgb[i] = Math.round(r / (ss * ss));
      rgb[i + 1] = Math.round(g / (ss * ss));
      rgb[i + 2] = Math.round(b / (ss * ss));
    }
  }
  const png = encodePng(size, rgb);
  cache.set(size, png);
  return png;
}

export default function handler(req, res) {
  const url = new URL(req.url, "https://ascend.local");
  const size = Number(url.searchParams.get("size") || 512);
  if (!SIZES.has(size)) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "text/plain");
    res.end("size must be 180, 192 or 512");
    return;
  }
  const png = renderIconPng(size);
  res.statusCode = 200;
  res.setHeader("Content-Type", "image/png");
  res.setHeader("Content-Length", png.length);
  // Versioned URL (?v=) in the manifest, so long caching is safe; a new
  // icon ships with a new v and Chrome sees a changed manifest icon.
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.end(req.method === "HEAD" ? undefined : png);
}
