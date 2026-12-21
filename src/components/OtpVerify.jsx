import { Fragment, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { authApi } from "../lib/api";
import { isCompleteOtpCode, otpCheckingWaitMs, otpHalves, OTP_TIMING, sanitizeOtpCode } from "../lib/otpCode";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  // entering | checking | success | leaving | error
  const [phase, setPhase] = useState("entering");
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const inputRef = useRef(null);
  const submitGuard = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const busy = phase === "checking" || phase === "success" || phase === "leaving" || resending;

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
    // Ref guard as well as state: a double-tap / repeated Enter in the same
    // tick must never submit the single-use code twice.
    if (busy || submitGuard.current || !isCompleteOtpCode(code) || !email.trim()) return;
    submitGuard.current = true;
    setPhase("checking");
    setError("");
    setNotice("");
    const startedAt = Date.now();
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    try {
      const r = onSubmit
        ? await onSubmit(email.trim(), code)
        : await authApi.verifyEmail({ email: email.trim(), code });
      // Hold the checking spring briefly even if the API answered instantly,
      // then play the fold-to-checkmark and hold it, then fade out. Only
      // after that do we hand over — for login, onVerified is what actually
      // completes sign-in, so the router can't yank this page away early.
      if (!reduced) await sleep(otpCheckingWaitMs(startedAt, Date.now()));
      if (!alive.current) return;
      setPhase("success");
      await sleep(reduced ? OTP_TIMING.reducedSuccessMs : OTP_TIMING.successHoldMs);
      if (!alive.current) return;
      if (!reduced) {
        setPhase("leaving");
        await sleep(OTP_TIMING.leavingMs);
        if (!alive.current) return;
      }
      onVerified?.(r?.message || "Your email is verified. You can sign in now.", r);
    } catch (err) {
      // Same minimum checking hold, so the error state doesn't flash either.
      if (!reduced) await sleep(otpCheckingWaitMs(startedAt, Date.now()));
      if (!alive.current) return;
      // Keep the code visible/readable in the error state (reel behaviour);
      // editing it returns to the entering state.
      setPhase("error");
      setError(err.message || "That code is invalid or has expired. Request a new one below.");
      inputRef.current?.focus();
    } finally {
      submitGuard.current = false;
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
    phase === "success" || phase === "leaving" ? "Code verified." :
    phase === "error" ? "That code didn't match." : "";

  return (
    <form className={`form otp-form is-${phase}`} onSubmit={verify} noValidate>
      <label className="field">
        <span className="field-label">Email</span>
        <input className="input" type="email" autoComplete="email" value={email} disabled={lockEmail} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </label>
      <div className="field">
        <label className="field-label" htmlFor="otp-code">6-digit code from your email</label>
        <div className={`otp-stage is-${phase === "leaving" ? "success" : phase}`} data-phase={phase}>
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
            disabled={phase === "checking" || phase === "success" || phase === "leaving"}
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
        {phase === "checking" ? busyLabel : phase === "success" || phase === "leaving" ? "Verified ✓" : submitLabel}
      </button>
      <button type="button" className="btn btn-ghost btn-block" onClick={resend} disabled={busy || cooldown > 0 || !email.trim()}>
        {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
      </button>
    </form>
  );
}
