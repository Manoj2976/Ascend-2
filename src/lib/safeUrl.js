// Only absolute http(s) links may be rendered as hrefs. Anything else
// (javascript:, data:, vbscript:, protocol-relative, credentialed URLs)
// is dropped so stored/imported data can never become a clickable payload.
export function safeExternalUrl(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s || s.length > 1000) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    if (u.username || u.password) return "";
    return u.href;
  } catch {
    return "";
  }
}
