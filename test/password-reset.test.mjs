import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { passwordHint, resetPayload, validateReset } from "../src/lib/passwordReset.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("reset validation mirrors registration password rules", () => {
  const base = { email: "a@example.com", code: "123456", token: "", password: "password123", confirm: "password123" };
  assert.deepEqual(validateReset(base), {});
  assert.ok(validateReset({ ...base, password: "short", confirm: "short" }).password);
  assert.ok(validateReset({ ...base, password: "x".repeat(101), confirm: "x".repeat(101) }).password);
  assert.ok(validateReset({ ...base, confirm: "different123" }).confirm);
  assert.ok(validateReset({ ...base, code: "12345" }).code);
  assert.ok(validateReset({ ...base, email: "not-an-email" }).email);
  // Link flow needs no email/code.
  assert.deepEqual(validateReset({ email: "", code: "", token: "tok", password: "password123", confirm: "password123" }), {});
  assert.match(passwordHint(""), /At least 8/);
});

test("reset payload sends token-only for links, email+code otherwise", () => {
  assert.deepEqual(
    resetPayload({ email: " a@example.com ", code: " 123456 ", token: "", password: " password123 " }),
    { email: "a@example.com", code: "123456", newPassword: " password123 " },
  );
  assert.deepEqual(
    resetPayload({ email: "a@example.com", code: "123456", token: "tok", password: "password123" }),
    { token: "tok", newPassword: "password123" },
  );
});

test("login links to forgot password and routes exist signed-in or out", () => {
  assert.match(read("src/pages/Login.jsx"), /Forgot password\?/);
  assert.match(read("src/pages/Login.jsx"), /to="\/forgot-password"/);
  const app = read("src/App.jsx");
  assert.match(app, /path="\/forgot-password" element=\{<ResetPassword \/>\}/);
  assert.match(app, /path="\/reset-password" element=\{<ResetPassword \/>\}/);
  assert.match(app, /pathname === "\/reset-password"/);
  assert.match(read("src/lib/routeLoaders.js"), /"\/reset-password": \(\) => import\("\.\.\/pages\/ResetPassword"\)/);
});

test("reset page uses generic messaging, 30-minute single-use code, then sign-in", () => {
  const page = read("src/pages/ResetPassword.jsx");
  assert.match(page, /forgotPassword/);
  assert.match(page, /resetPassword\(resetPayload/);
  assert.match(page, /expires in 30 minutes/);
  assert.match(page, /autoComplete="one-time-code"/);
  assert.match(page, /signed out everywhere/);
  assert.match(page, /navigate\("\/login"\)/);
  const api = read("src/lib/api.js");
  assert.match(api, /\/api\/auth\/forgot-password/);
  assert.match(api, /\/api\/auth\/reset-password/);
});
