import { Fragment, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { authApi } from "../lib/api";
import { isCompleteOtpCode, otpHalves, sanitizeOtpCode } from "../lib/otpCode";

// 6-digit email OTP entry + resend, shared by signup verification,
// /verify-email and the login second step. By default it talks to the
// signup-verification endpoints; the login page passes onSubmit/onResend to
// use the login-OTP endpoints instead (where success returns the JWT).
// The backend stores only a hash of the code, expires it quickly and limits
// attempts; resend responses are generic.
//
// Reel-inspired presentation: the code sits in two glass halves joined at a
// dash seam (123 – 456). While checking, the halves join and the bar winds
// like a spring; on success the halves fold at the seam and the digits pour
// into a green checkmark; on error the seam opens and a red "!" stands up
// while the code stays readable. A single real input overlays the stage, so
// typing, paste, SMS/email autofill and screen readers keep working exactly
// as before — the halves are aria-hidden decoration.
export default function OtpVerify({
  email: initialEmail = "",
  onVerified,
  onSubmit,
  onResend,
  autoFocus = true,
  lockEmail = false,
  submitLabel = "Verify email",
  busyLabel = "Verifying…",
  hint = "The code expires soon and can be used once.",
}) {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  // entering | checking | success | error
  const [phase, setPhase] = useState("entering");
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const inputRef = useRef(null);
  const busy = phase === "checking" || phase === "success" || resending;

  useEffect(() => setEmail(initialEmail), [initialEmail]);
  useEffect(() => {
    if (!cooldown) return undefined;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const changeCode = (value) => {
    setCode(sanitizeOtpCode(value));
    if (phase === "error") {
      setPhase("entering");
      setError("");
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    if (busy || !isCompleteOtpCode(code) || !email.trim()) return;
    setPhase("checking");
    setError("");
    setNotice("");
    try {
      const r = onSubmit
        ? await onSubmit(email.trim(), code)
        : await authApi.verifyEmail({ email: email.trim(), code });
      setPhase("success");
      // Let the fold-to-checkmark play before handing over (sign-in flips
      // the page). Reduced-motion users skip straight through.
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      setTimeout(() => onVerified?.(r?.message || "Your email is verified. You can sign in now.", r), reduced ? 0 : 950);
    } catch (err) {
      // Keep the code visible/readable in the error state (reel behaviour);
      // editing it returns to the entering state.
      setPhase("error");
      setError(err.message || "That code is invalid or has expired. Request a new one below.");
      inputRef.current?.focus();
    }
  };

  const resend = async () => {
    if (busy || cooldown || !email.trim()) return;
    setResending(true);
    setError("");
    try {
      const r = onResend ? await onResend(email.trim()) : await authApi.resendVerification(email.trim());
      setNotice(r?.message || "If that email needs verification, a new code is on its way.");
      setCooldown(60);
      setCode("");
      setPhase("entering");
      inputRef.current?.focus();
    } catch (err) {
      setError(err.message || "Couldn't send right now. Try again in a moment.");
    } finally {
      setResending(false);
    }
  };

  const halves = otpHalves(code);
  const statusText =
    phase === "checking" ? "Checking your code…" :
    phase === "success" ? "Code verified." :
    phase === "error" ? "That code didn't match." : "";

  return (
    <form className="form" onSubmit={verify} noValidate>
      <label className="field">
        <span className="field-label">Email</span>
        <input className="input" type="email" autoComplete="email" value={email} disabled={lockEmail} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </label>
      <div className="field">
        <label className="field-label" htmlFor="otp-code">6-digit code from your email</label>
        <div className={`otp-stage is-${phase}`} data-phase={phase}>
          <div className="otp-bar" aria-hidden="true">
            {halves.map((half, h) => (
              <Fragment>
              {h === 1 && (
                <span className="otp-seam" aria-hidden="true">
                  <span className="otp-dash" />
                  <span className="otp-bang">!</span>
                </span>
              )}
              <div className={`otp-half otp-half-${h === 0 ? "left" : "right"}`}>
                {[0, 1, 2].map((i) => {
                  const digit = half[i] || "";
                  const slot = h * 3 + i;
                  return (
                    <span
                      key={i}
                      className={`otp-digit${digit ? " filled" : ""}${phase === "entering" && slot === code.length ? " active" : ""}`}
                      style={{ "--pour-delay": `${slot * 55}ms` }}
                    >
                      {digit || "·"}
                    </span>
                  );
                })}
              </div>
              </Fragment>
            ))}
            <span className="otp-check" aria-hidden="true">
              <svg viewBox="0 0 52 52" focusable="false">
                <circle cx="26" cy="26" r="24" />
                <path d="M15 27.5 23 35 38 19" />
              </svg>
            </span>
          </div>
          <input
            ref={inputRef}
            id="otp-code"
            className="otp-real-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus={autoFocus}
            maxLength={6}
            value={code}
            disabled={phase === "checking" || phase === "success"}
            onChange={(e) => changeCode(e.target.value)}
            aria-label="6-digit verification code"
            aria-invalid={phase === "error" || undefined}
            aria-describedby="otp-hint otp-status"
          />
        </div>
        <span className="field-hint" id="otp-hint">{hint}</span>
        <span className="sr-only" id="otp-status" role="status" aria-live="polite">{statusText}</span>
      </div>
      {error && (
        <div className="auth-msg" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="auth-msg auth-ok" role="status" aria-live="polite">
          {notice}
        </div>
      )}
      <button className="btn btn-primary btn-block" disabled={busy || !isCompleteOtpCode(code) || !email.trim()}>
        {phase === "checking" ? <Loader2 size={17} className="spin" /> : null}
        {phase === "checking" ? busyLabel : phase === "success" ? "Verified ✓" : submitLabel}
      </button>
      <button type="button" className="btn btn-ghost btn-block" onClick={resend} disabled={busy || cooldown > 0 || !email.trim()}>
        {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
      </button>
    </form>
  );
}
