import { test } from "node:test";
import assert from "node:assert/strict";
import { loginNeedsOtp, loginIssuedToken } from "../src/lib/loginOtp.js";

test("login OTP enabled: step 1 requires a code and carries no token", () => {
  const step1 = { token: null, email: "a@example.com", name: null, otpRequired: true, message: "code sent" };
  assert.equal(loginNeedsOtp(step1), true);
  assert.equal(loginIssuedToken(step1), false);
});

test("login OTP disabled: step 1 issues the token directly", () => {
  const step1 = { token: "jwt", email: "a@example.com", name: "A", otpRequired: false, message: null };
  assert.equal(loginNeedsOtp(step1), false);
  assert.equal(loginIssuedToken(step1), true);
});

test("older backend response without otpRequired still signs in", () => {
  const step1 = { token: "jwt", email: "a@example.com", name: "A" };
  assert.equal(loginNeedsOtp(step1), false);
  assert.equal(loginIssuedToken(step1), true);
});

test("empty or missing responses never count as signed in", () => {
  for (const r of [null, undefined, {}, { otpRequired: true, token: "jwt" }]) {
    assert.equal(loginNeedsOtp(r), false);
  }
  assert.equal(loginIssuedToken(null), false);
  assert.equal(loginIssuedToken({}), false);
});
