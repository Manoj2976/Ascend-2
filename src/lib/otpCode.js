// Pure helpers for the 6-digit OTP entry: sanitising typed/pasted codes and
// splitting them into the two visual halves (123 – 456) the animation folds.
export function sanitizeOtpCode(value) {
  return String(value ?? "").replace(/\D/g, "").slice(0, 6);
}

export function otpHalves(code) {
  const clean = sanitizeOtpCode(code);
  return [clean.slice(0, 3), clean.slice(3, 6)];
}

export function isCompleteOtpCode(code) {
  return sanitizeOtpCode(code).length === 6;
}
