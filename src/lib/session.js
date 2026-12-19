// Decode (without verifying — the backend verifies) a JWT's expiry so the
// UI can sign out cleanly when the 24-hour session ends instead of waiting
// for the next API call to fail with 401.
export function tokenExpiryMs(token) {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = JSON.parse(json)?.exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export function tokenExpired(token, now = Date.now()) {
  const exp = tokenExpiryMs(token);
  return exp !== null && exp <= now;
}
