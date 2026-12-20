// Password-reset helpers shared by the reset page and its tests.
// Validation mirrors registration (backend: 8-100 characters).

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function passwordHint(p) {
  if (!p) return "At least 8 characters.";
  if (p.length < 8) return `${8 - p.length} more character${8 - p.length === 1 ? "" : "s"} needed.`;
  if (p.length < 12) return "Good. A longer passphrase is even better.";
  return "Strong length.";
}

export function validateReset({ email, code, token, password, confirm }) {
  const fields = {};
  if (!token) {
    if (!EMAIL_RE.test((email || "").trim())) fields.email = "Enter a valid email address.";
    if (!/^\d{6}$/.test((code || "").trim())) fields.code = "Enter the 6-digit code from your email.";
  }
  if (!password || password.length < 8) fields.password = "Use at least 8 characters.";
  else if (password.length > 100) fields.password = "Use at most 100 characters.";
  if (confirm !== password) fields.confirm = "The passwords don't match.";
  return fields;
}

export function resetPayload({ email, code, token, password }) {
  // Link flow sends the token only; code flow sends email + code. The new
  // password is never trimmed (spaces may be intentional).
  return token
    ? { token, newPassword: password }
    : { email: (email || "").trim(), code: (code || "").trim(), newPassword: password };
}
