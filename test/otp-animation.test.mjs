import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isCompleteOtpCode, otpHalves, sanitizeOtpCode } from "../src/lib/otpCode.js";

test("sanitizes typed and pasted OTP codes", () => {
  assert.equal(sanitizeOtpCode("12 34-56"), "123456");
  assert.equal(sanitizeOtpCode("abc1234567"), "123456");
  assert.equal(sanitizeOtpCode(null), "");
});

test("splits the code into two halves at the seam", () => {
  assert.deepEqual(otpHalves("123456"), ["123", "456"]);
  assert.deepEqual(otpHalves("12"), ["12", ""]);
  assert.equal(isCompleteOtpCode("123456"), true);
  assert.equal(isCompleteOtpCode("12345"), false);
});

test("OTP component keeps real-input autofill and all animation states", () => {
  const src = readFileSync(new URL("../src/components/OtpVerify.jsx", import.meta.url), "utf8");
  assert.match(src, /autoComplete="one-time-code"/);
  assert.match(src, /inputMode="numeric"/);
  for (const phase of ["entering", "checking", "success", "error"]) {
    assert.match(src, new RegExp(`"${phase}"`));
  }
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /Resend code/);
});

test("OTP CSS has spring wind, fold-to-check, error bang and reduced motion", () => {
  const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  for (const needle of ["otp-wind", "otp-pour", "otp-bang", "is-checking", "is-success", "is-error"]) {
    assert.ok(css.includes(needle), needle);
  }
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\s*\.otp-bar/);
});
