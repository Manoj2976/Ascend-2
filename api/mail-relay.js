import { createHmac, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';

// Vercel Node Function: signed HTTPS relay so the Render-free backend (which
// cannot open outbound SMTP ports) can still send OTP mail through iCloud
// SMTP. Only requests HMAC-signed with MAIL_RELAY_SECRET are accepted, the
// sender is fixed by server env, and payloads are strictly validated.
// Secrets, codes and message bodies are never logged.
export const config = { api: { bodyParser: false }, maxDuration: 20 };

const MAX_BODY_BYTES = 32_768;
const MAX_SKEW_SECONDS = 300;
const EMAIL_RE = /^[^\s@<>()[\]\\.,;:"']+@[^\s@<>()[\]\\.,;:"']+\.[^\s@<>()[\]\\.,;:"']+$/;

// HMAC-SHA512 is the current signature scheme; HMAC-SHA256 is accepted only
// as a legacy fallback while the backend transitions. Both sign the same
// bytes: `${timestamp}.${rawBody}`, hex-encoded, optionally prefixed with
// `sha512=` / `sha256=` respectively. Anything else fails closed.
const SIGNATURE_ALGORITHMS = { sha512: 128, sha256: 64 }; // algorithm -> hex length

export function sign(secret, timestamp, rawBody, algorithm = 'sha512') {
  if (!Object.hasOwn(SIGNATURE_ALGORITHMS, algorithm)) throw new Error('unsupported signature algorithm');
  return createHmac(algorithm, secret).update(`${timestamp}.`).update(rawBody).digest('hex');
}

export function verifySignature(secret, timestamp, rawBody, signature, nowSeconds) {
  if (!secret || !/^\d{10}$/.test(String(timestamp ?? ''))) return false;
  if (!Number.isFinite(nowSeconds) || Math.abs(nowSeconds - Number(timestamp)) > MAX_SKEW_SECONDS) return false;
  const match = /^(?:(sha512|sha256)=)?([0-9a-f]+)$/i.exec(String(signature ?? ''));
  if (!match) return false;
  const [, prefix, provided] = match;
  // A prefix pins the algorithm (and so the exact length); a bare hex
  // signature is identified by its length. Mismatches are rejected.
  const algorithm = prefix?.toLowerCase()
    ?? Object.keys(SIGNATURE_ALGORITHMS).find((name) => SIGNATURE_ALGORITHMS[name] === provided.length);
  if (!algorithm || provided.length !== SIGNATURE_ALGORITHMS[algorithm]) return false;
  const expected = Buffer.from(sign(secret, timestamp, rawBody, algorithm), 'hex');
  const actual = Buffer.from(provided, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function validatePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const keys = Object.keys(payload);
  if (keys.some((k) => !['to', 'subject', 'text', 'html'].includes(k))) return null;
  const { to, subject, text, html } = payload;
  if (typeof to !== 'string' || to.length > 254 || /[\r\n]/.test(to) || !EMAIL_RE.test(to.trim())) return null;
  if (typeof subject !== 'string' || !subject.trim() || subject.length > 200 || /[\r\n]/.test(subject)) return null;
  if (text !== undefined && (typeof text !== 'string' || text.length > 10_000)) return null;
  if (html !== undefined && (typeof html !== 'string' || html.length > 20_000)) return null;
  if (!text?.trim() && !html?.trim()) return null;
  const msg = { to: to.trim(), subject: subject.trim() };
  if (text !== undefined) msg.text = text;
  if (html !== undefined) msg.html = html;
  return msg;
}

async function readRawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function defaultSendMail(env) {
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST || 'smtp.mail.me.com',
    port: Number(env.SMTP_PORT || 587),
    secure: false, // STARTTLS upgrade on 587
    requireTLS: true,
    auth: { user: env.SMTP_USERNAME, pass: env.SMTP_PASSWORD },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 12_000,
  });
  const from = (env.MAIL_FROM || env.SMTP_USERNAME || '').trim();
  return (msg) => transporter.sendMail({ from, replyTo: from, ...msg });
}

export function createHandler({ env = process.env, sendMail, now = () => Math.floor(Date.now() / 1000) } = {}) {
  return async function handler(req, res) {
    const fail = (status) => res.status(status).json({ ok: false, error: 'mail relay rejected' });
    if (req.method !== 'POST') return fail(405);
    if (!env.MAIL_RELAY_SECRET || !env.SMTP_USERNAME || !env.SMTP_PASSWORD) return fail(503);
    const raw = await readRawBody(req).catch(() => null);
    if (!raw) return fail(413);
    const timestamp = req.headers['x-ascend-timestamp'];
    const signature = req.headers['x-ascend-signature'];
    if (!verifySignature(env.MAIL_RELAY_SECRET, timestamp, raw, signature, now())) return fail(401);
    let payload;
    try { payload = JSON.parse(raw.toString('utf8')); } catch { return fail(400); }
    const msg = validatePayload(payload);
    if (!msg) return fail(400);
    try {
      await (sendMail ?? defaultSendMail(env))(msg);
    } catch {
      return fail(502); // generic: never leak SMTP details or the payload
    }
    return res.status(200).json({ ok: true });
  };
}

export default createHandler();
