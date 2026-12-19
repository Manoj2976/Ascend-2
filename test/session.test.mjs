import test from "node:test";
import assert from "node:assert/strict";
import { tokenExpiryMs, tokenExpired } from "../src/lib/session.js";

const makeToken = (exp) =>
  `header.${Buffer.from(JSON.stringify({ sub: "u", exp })).toString("base64url")}.sig`;

test("24-hour session token expires exactly one day after issue", () => {
  const iat = 1_800_000_000;
  const token = makeToken(iat + 24 * 60 * 60);
  assert.equal(tokenExpiryMs(token), (iat + 86400) * 1000);
  assert.equal(tokenExpired(token, iat * 1000), false);
  assert.equal(tokenExpired(token, (iat + 86400) * 1000), true);
});

test("malformed tokens have no expiry and are left to the backend", () => {
  assert.equal(tokenExpiryMs("not-a-jwt"), null);
  assert.equal(tokenExpired("not-a-jwt"), false);
});
