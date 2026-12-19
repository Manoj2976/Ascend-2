import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { authApi } from "../lib/api";

// 6-digit email OTP entry + resend, shared by signup verification,
// /verify-email and the login second step. By default it talks to the
// signup-verification endpoints; the login page passes onSubmit/onResend to
// use the login-OTP endpoints instead (where success returns the JWT).
// The backend stores only a hash of the code, expires it quickly and limits
// attempts; resend responses are generic.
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => setEmail(initialEmail), [initialEmail]);
  useEffect(() => {
    if (!cooldown) return undefined;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const verify = async (e) => {
    e.preventDefault();
    if (busy || code.length !== 6 || !email.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = onSubmit
        ? await onSubmit(email.trim(), code)
        : await authApi.verifyEmail({ email: email.trim(), code });
      onVerified?.(r?.message || "Your email is verified. You can sign in now.", r);
    } catch (err) {
      setError(err.message || "That code is invalid or has expired. Request a new one below.");
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (busy || cooldown || !email.trim()) return;
    setBusy(true);
    setError("");
    try {
      const r = onResend ? await onResend(email.trim()) : await authApi.resendVerification(email.trim());
      setNotice(r?.message || "If that email needs verification, a new code is on its way.");
      setCooldown(60);
    } catch (err) {
      setError(err.message || "Couldn't send right now. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={verify} noValidate>
      <label className="field">
        <span className="field-label">Email</span>
        <input className="input" type="email" autoComplete="email" value={email} disabled={lockEmail} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </label>
      <label className="field">
        <span className="field-label">6-digit code from your email</span>
        <input
          className="input otp-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="123456"
          aria-label="6-digit verification code"
        />
        <span className="field-hint">{hint}</span>
      </label>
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
      <button className="btn btn-primary btn-block" disabled={busy || code.length !== 6 || !email.trim()}>
        {busy ? <Loader2 size={17} className="spin" /> : null}
        {busy ? busyLabel : submitLabel}
      </button>
      <button type="button" className="btn btn-ghost btn-block" onClick={resend} disabled={busy || cooldown > 0 || !email.trim()}>
        {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
      </button>
    </form>
  );
}
