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

// Animation timing (ms). The checking spring is held for a minimum so a fast
// API response doesn't flash past it; the success fold + checkmark draw
// (~0.9s of CSS) is held, then the form fades/scales out before handover.
// Worst case with an instant API: 500 + 950 + 300 = 1.75s click-to-home.
// Reduced-motion users get a brief static "verified" hold, no animation.
export const OTP_TIMING = {
  checkingMinMs: 500,
  successHoldMs: 950,
  leavingMs: 300,
  reducedSuccessMs: 400,
};

// How long to keep showing "checking" so it stays visible at least minMs.
export function otpCheckingWaitMs(startedAt, now, minMs = OTP_TIMING.checkingMinMs) {
  return Math.max(0, minMs - (now - startedAt));
}
