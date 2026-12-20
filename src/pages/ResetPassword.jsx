import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import AuthLayout, { PasswordInput } from "../components/AuthLayout";
import { authApi } from "../lib/api";
import { EMAIL_RE, passwordHint, resetPayload, validateReset } from "../lib/passwordReset";

// Forgot / reset password.
// Step 1 (no link token): enter email -> backend always answers the same
// generic message (no account enumeration) and emails a 6-digit code plus
// a reset link when the account exists. Step 2: code (or the link's token)
// + new password. The code/link expires in 30 minutes and works once.
// After a reset, existing sessions are invalidated server-side and the
// user signs in with the new password (+ email OTP when enabled).
export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";
  const [step, setStep] = useState(token ? "reset" : "request"); // request | reset | done
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fields, setFields] = useState({});

  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return undefined;
    }
    const id = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(id);
  }, [busy]);

  const requestCode = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!EMAIL_RE.test(email.trim())) {
      setFields({ email: "Enter a valid email address." });
      return;
    }
    setFields({});
    setError("");
    setBusy(true);
    try {
      const r = await authApi.forgotPassword(email.trim());
      setNotice(r?.message || "If an account exists for that email, a password reset code has been sent. It expires in 30 minutes.");
      setStep("reset");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    if (busy) return;
    const f = validateReset({ email, code, token, password, confirm });
    setFields(f);
    setError("");
    if (Object.keys(f).length) return;
    setBusy(true);
    try {
      const r = await authApi.resetPassword(resetPayload({ email, code, token, password }));
      setNotice(r?.message || "Your password has been reset. Sign in with your new password.");
      setPassword("");
      setConfirm("");
      setCode("");
      // Keep the token out of the address bar / history from here on.
      window.history.replaceState(null, "", "/reset-password");
      setStep("done");
      setTimeout(() => navigate("/login"), 2500);
    } catch (err) {
      if (err.fields && Object.keys(err.fields).length) {
        setFields({ password: err.fields.newPassword || "" });
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (step === "done") {
    return (
      <AuthLayout title="Password reset" subtitle={notice}>
        <div className="center">
          <CheckCircle2 size={40} color="var(--accent)" />
          <p style={{ marginTop: 14 }}>
            <Link className="btn btn-primary" to="/login">
              Sign in to Ascend
            </Link>
          </p>
          <p className="small muted">You were signed out everywhere. Sign in with your new password.</p>
        </div>
      </AuthLayout>
    );
  }

  if (step === "request") {
    return (
      <AuthLayout
        title="Forgot password?"
        subtitle="Enter your account email and we will send a 6-digit reset code and link."
        footer={
          <p>
            Remembered it? <Link to="/login">Sign in</Link>
          </p>
        }
      >
        <form className="form" onSubmit={requestCode} noValidate>
          <label className="field">
            <span className="field-label">Email</span>
            <input
              className={`input ${fields.email ? "bad" : ""}`}
              type="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            {fields.email && <span className="field-err">{fields.email}</span>}
          </label>
          <div className="auth-msg" role="alert" aria-live="assertive">
            {error}
          </div>
          <button className="btn btn-primary btn-block" disabled={busy || !email.trim()}>
            {busy ? <Loader2 size={17} className="spin" /> : null}
            {busy ? "Sending code…" : "Send reset code"}
          </button>
          {slow && <p className="small muted center">Waking the server up. The first request can take up to a minute.</p>}
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset password"
      subtitle={
        token
          ? "Choose a new password for your Ascend account."
          : "Enter the 6-digit code we emailed you and choose a new password. The code expires in 30 minutes."
      }
      footer={
        <p>
          <Link to="/login">Back to sign in</Link>
        </p>
      }
    >
      {notice && (
        <div className="auth-msg auth-ok" role="status" aria-live="polite" style={{ marginBottom: 12 }}>
          {notice}
        </div>
      )}
      <form className="form" onSubmit={submitReset} noValidate>
        {!token && (
          <>
            <label className="field">
              <span className="field-label">Email</span>
              <input
                className={`input ${fields.email ? "bad" : ""}`}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
              {fields.email && <span className="field-err">{fields.email}</span>}
            </label>
            <label className="field">
              <span className="field-label">Reset code</span>
              <input
                className={`input reset-code-input ${fields.code ? "bad" : ""}`}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                aria-label="6-digit password reset code"
              />
              {fields.code ? (
                <span className="field-err">{fields.code}</span>
              ) : (
                <span className="field-hint">Check spam if it doesn't arrive. You can also use the link in the email.</span>
              )}
            </label>
          </>
        )}
        <label className="field">
          <span className="field-label">New password</span>
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            show={show}
            onToggle={() => setShow((s) => !s)}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
          {fields.password ? <span className="field-err">{fields.password}</span> : <span className="field-hint">{passwordHint(password)}</span>}
        </label>
        <label className="field">
          <span className="field-label">Confirm new password</span>
          <input
            className={`input ${fields.confirm ? "bad" : ""}`}
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Repeat your new password"
          />
          {fields.confirm && <span className="field-err">{fields.confirm}</span>}
        </label>
        <div className="auth-msg" role="alert" aria-live="assertive">
          {error}
        </div>
        <button className="btn btn-primary btn-block" disabled={busy || !password || !confirm || (!token && code.length !== 6)}>
          {busy ? <Loader2 size={17} className="spin" /> : null}
          {busy ? "Resetting…" : "Reset password"}
        </button>
        {slow && <p className="small muted center">Waking the server up. The first request can take up to a minute.</p>}
      </form>
    </AuthLayout>
  );
}
