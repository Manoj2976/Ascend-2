import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "./api";

export { authApi };
import { GUEST_KEY } from "./store";
import { loginIssuedToken } from "./loginOtp";
import { tokenExpired, tokenExpiryMs } from "./session";

// status: "out" (show login) | "guest" (local only, no account) | "user" (signed in)
const KEY = "ascend:auth";
const AuthCtx = createContext(null);

function loadAuth() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || "null");
    if (a?.guest) return { status: "guest" };
    if (a?.token && a?.email && !tokenExpired(a.token)) return { status: "user", token: a.token, email: a.email, name: a.name || "" };
  } catch {
    /* corrupted value: fall through to logged out */
  }
  return { status: "out" };
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadAuth);

  useEffect(() => {
    try {
      if (auth.status === "out") localStorage.removeItem(KEY);
      else if (auth.status === "guest") localStorage.setItem(KEY, JSON.stringify({ guest: true }));
      else localStorage.setItem(KEY, JSON.stringify({ token: auth.token, email: auth.email, name: auth.name }));
    } catch {
      /* storage blocked */
    }
  }, [auth]);

  const signIn = (r) => setAuth({ status: "user", token: r.token, email: r.email, name: r.name || "" });

  // Sign-in step 1 (email + password). With login OTP enabled the backend
  // returns { otpRequired: true } and no token, so only sign in when a JWT
  // was actually issued; the caller then shows the OTP step.
  const login = useCallback(async (email, password) => {
    const r = await authApi.login(email.trim(), password);
    if (loginIssuedToken(r)) signIn(r);
    return r;
  }, []);
  // Sign-in step 2: the emailed code. The JWT arrives only on success.
  // With holdSignIn, the token is returned but NOT stored yet: the OTP page
  // plays its success animation first and then calls completeSignIn, so the
  // router doesn't unmount the animation the instant the code validates.
  const verifyLoginOtp = useCallback(async (email, code, { holdSignIn = false } = {}) => {
    const r = await authApi.verifyLoginOtp(email.trim(), code);
    if (!holdSignIn) signIn(r);
    return r;
  }, []);
  const completeSignIn = useCallback((r) => {
    if (r?.token) signIn(r);
  }, []);
  const resendLoginOtp = useCallback(
    (email, password) => authApi.resendLoginOtp(email.trim(), password),
    []
  );
  // New accounts must verify their email first: register returns no token,
  // so only sign in if the backend actually issued one (older backends).
  const signup = useCallback(async (name, email, password) => {
    const r = await authApi.register(name.trim(), email.trim(), password);
    if (r?.token) signIn(r);
    return r;
  }, []);
  const continueAsGuest = useCallback(() => setAuth({ status: "guest" }), []);
  const logout = useCallback(() => setAuth({ status: "out" }), []);

  // Sessions last 24 hours: sign out cleanly the moment the token expires
  // (local data is kept; sync also logs out on any 401 as a backstop).
  useEffect(() => {
    if (auth.status !== "user") return;
    const exp = tokenExpiryMs(auth.token);
    if (exp === null) return;
    const ms = exp - Date.now();
    if (ms <= 0) { logout(); return; }
    const timer = setTimeout(logout, Math.min(ms, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [auth, logout]);

  // Each account keeps its own data on this device, so two people (or two accounts) never mix.
  const storageKey = auth.status === "user" ? `${GUEST_KEY}:u:${auth.email.toLowerCase()}` : GUEST_KEY;

  const value = useMemo(
    () => ({ auth, storageKey, login, verifyLoginOtp, completeSignIn, resendLoginOtp, signup, continueAsGuest, logout }),
    [auth, storageKey, login, verifyLoginOtp, completeSignIn, resendLoginOtp, signup, continueAsGuest, logout]
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
