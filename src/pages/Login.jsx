import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import AuthLayout, { PasswordInput } from "../components/AuthLayout";
import { useAuth } from "../lib/auth";
import OtpVerify from "../components/OtpVerify";
import { loginNeedsOtp } from "../lib/loginOtp";

// Two-step sign-in: email + password first. If the backend has login OTP
// enabled and the password was correct, it emails a 6-digit code and returns
// no token; this page then shows the code step, and the JWT (and the app)
// only arrive after the code validates. With login OTP disabled, step 1
// returns the token directly, exactly as before.
export default function Login() {
  const { login, verifyLoginOtp, completeSignIn, resendLoginOtp, continueAsGuest } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [notice, setNotice] = useState("");

  // free hosting can take a while to wake up: tell people instead of leaving a silent spinner
  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return undefined;
    }
    const id = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(id);
  }, [busy]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    setUnverified(false);
    setBusy(true);
    try {
      const r = await login(email, password);
      if (loginNeedsOtp(r)) {
        setOtpStep(true);
        setNotice(r.message || "We sent a 6-digit sign-in code to your email. Enter it to finish signing in.");
      }
      // Otherwise a token was issued and auth state flips to signed-in.
    } catch (err) {
      if (err.code === "EMAIL_NOT_VERIFIED") {
        setUnverified(true);
        setError("Please verify your email before signing in. Enter the 6-digit code from your inbox below, or resend a new code.");
      } else {
        setError(err.status === 401 ? "Wrong email or password." : err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const backToPassword = () => {
    setOtpStep(false);
    setPassword("");
    setError("");
    setNotice("");
  };

  if (otpStep) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle="Your password was correct. Enter the 6-digit code we emailed you to finish signing in."
        footer={
          <button type="button" className="link-btn" onClick={backToPassword}>
            Back to sign in
          </button>
        }
      >
        {notice && (
          <div className="auth-msg auth-ok" role="status" aria-live="polite">
            {notice}
          </div>
        )}
        <OtpVerify
          email={email}
          lockEmail
          submitLabel="Verify and sign in"
          busyLabel="Signing in…"
          hint="The code expires in 10 minutes and can be used once. Check spam if it doesn't arrive."
          onSubmit={(em, code) => verifyLoginOtp(em, code, { holdSignIn: true })}
          onResend={(em) => resendLoginOtp(em, password)}
          onVerified={(_msg, r) => {
            // The OTP success animation has finished; only now store the JWT
            // so auth flips to signed-in and the router leaves this page.
            completeSignIn(r);
          }}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue your placement journey."
      footer={
        <>
          <p>
            New here? <Link to="/signup">Create an account</Link>
          </p>
          <button type="button" className="link-btn" onClick={continueAsGuest}>
            Continue without an account
          </button>
          <span className="small muted">Your data then stays on this device only.</span>
        </>
      }
    >
      <form className="form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field-label">Email</span>
          <input className="input" type="email" autoComplete="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} show={show} onToggle={() => setShow((s) => !s)} autoComplete="current-password" placeholder="Your password" />
        </label>
        <div className="auth-row-end">
          <Link className="link-btn" to="/forgot-password">
            Forgot password?
          </Link>
        </div>

        <div className="auth-msg" role="alert" aria-live="assertive">
          {error}
        </div>
        {notice && (
          <div className="auth-msg auth-ok" role="status" aria-live="polite">
            {notice}
          </div>
        )}

        <button className="btn btn-primary btn-block" disabled={busy || !email.trim() || !password}>
          {busy ? <Loader2 size={17} className="spin" /> : null}
          {busy ? "Signing in…" : "Sign in"}
        </button>
        {slow && <p className="small muted center">Waking the server up. The first sign-in can take up to a minute.</p>}
      </form>

      {unverified && (
        <div style={{ marginTop: 8 }}>
          <OtpVerify
            email={email}
            autoFocus={false}
            onVerified={(msg) => {
              setUnverified(false);
              setError("");
              setNotice(`${msg} Now sign in with your password.`);
            }}
          />
        </div>
      )}
    </AuthLayout>
  );
}
