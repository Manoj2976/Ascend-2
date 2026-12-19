import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import OtpVerify from "../components/OtpVerify";
import { authApi } from "../lib/api";

// Email verification: enter the 6-digit OTP sent to your inbox.
// A ?token= link (if present in the email) is also accepted.
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";
  const emailParam = params.get("email") || "";
  const [state, setState] = useState(token ? "verifying" : "otp"); // verifying | otp | done
  const [message, setMessage] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (!token || ran.current) return;
    ran.current = true;
    authApi
      .verifyEmail({ token })
      .then((r) => {
        setMessage(r?.message || "Your email is verified. You can sign in now.");
        setState("done");
        window.history.replaceState(null, "", "/verify-email");
      })
      .catch(() => setState("otp")); // fall back to OTP entry
  }, [token]);

  return (
    <AuthLayout
      title={state === "done" ? "Email verified" : "Verify your email"}
      subtitle={
        state === "verifying"
          ? "Checking your verification link…"
          : state === "done"
            ? message
            : "Enter the 6-digit code we sent to your email."
      }
      footer={
        <p>
          <Link to="/login">Go to sign in</Link>
        </p>
      }
    >
      {state === "verifying" && (
        <div className="center" role="status" aria-live="polite">
          <Loader2 size={28} className="spin" />
        </div>
      )}
      {state === "done" && (
        <div className="center">
          <CheckCircle2 size={40} color="var(--green)" />
          <p style={{ marginTop: 14 }}>
            <Link className="btn btn-primary" to="/login">
              Sign in to Ascend
            </Link>
          </p>
        </div>
      )}
      {state === "otp" && (
        <OtpVerify
          email={emailParam}
          onVerified={(msg) => {
            setMessage(msg);
            setState("done");
            setTimeout(() => navigate("/login"), 1200);
          }}
        />
      )}
    </AuthLayout>
  );
}
