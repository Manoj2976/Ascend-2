import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
import { createHandler, sign, validatePayload, verifySignature } from '../api/mail-relay.js';

const SECRET = 'test-secret-at-least-long';
const NOW = 1_767_000_000;

// Independent of the module's sign(): the wire format is hex HMAC over
// `${timestamp}.${rawBody}`.
const hmac = (algorithm, timestamp, raw) =>
  createHmac(algorithm, SECRET).update(`${timestamp}.`).update(raw).digest('hex');

function mockReq(body, { timestamp = String(NOW), signature, method = 'POST' } = {}) {
  const raw = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const req = Readable.from([raw]);
  req.method = method;
  req.headers = {
    'x-ascend-timestamp': timestamp,
    'x-ascend-signature': signature ?? `sha512=${hmac('sha512', timestamp, raw)}`,
  };
  return req;
}
function mockRes() {
  return {
    statusCode: null, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}
const env = { MAIL_RELAY_SECRET: SECRET, SMTP_USERNAME: 'sender@icloud.com', SMTP_PASSWORD: 'app-password' };
const good = { to: 'user@example.com', subject: 'Your Ascend sign-in code', text: 'code 123456' };

test('valid signed request sends with fixed payload', async () => {
  let sent;
  const handler = createHandler({ env, now: () => NOW, sendMail: async (m) => { sent = m; } });
  const res = mockRes();
  await handler(mockReq(good), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(sent, good);
});

test('legacy SHA-256 signed request is still accepted during transition', async () => {
  let sent;
  const handler = createHandler({ env, now: () => NOW, sendMail: async (m) => { sent = m; } });
  const raw = Buffer.from(JSON.stringify(good));
  const res = mockRes();
  await handler(mockReq(good, { signature: `sha256=${hmac('sha256', String(NOW), raw)}` }), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(sent, good);
});

test('bad signature, stale timestamp and wrong method are rejected', async () => {
  const handler = createHandler({ env, now: () => NOW, sendMail: async () => { throw new Error('must not send'); } });
  let res = mockRes();
  await handler(mockReq(good, { signature: `sha512=${'0'.repeat(128)}` }), res);
  assert.equal(res.statusCode, 401);
  res = mockRes();
  await handler(mockReq(good, { signature: `sha256=${'0'.repeat(64)}` }), res);
  assert.equal(res.statusCode, 401);
  res = mockRes();
  await handler(mockReq(good, { timestamp: String(NOW - 3600) }), res);
  assert.equal(res.statusCode, 401);
  res = mockRes();
  await handler(mockReq(good, { method: 'GET' }), res);
  assert.equal(res.statusCode, 405);
});

test('payload validation blocks sender spoofing and header injection', () => {
  assert.equal(validatePayload({ ...good, from: 'evil@example.com' }), null);
  assert.equal(validatePayload({ ...good, subject: 'Hi\r\nBcc: x@example.com' }), null);
  assert.equal(validatePayload({ ...good, to: 'a@example.com, b@example.com' }), null);
  assert.equal(validatePayload({ to: good.to, subject: 'x' }), null);
  assert.ok(validatePayload(good));
});

test('smtp failure is a generic 502', async () => {
  const handler = createHandler({ env, now: () => NOW, sendMail: async () => { throw new Error('smtp detail'); } });
  const res = mockRes();
  await handler(mockReq(good), res);
  assert.equal(res.statusCode, 502);
  assert.ok(!JSON.stringify(res.body).includes('smtp detail'));
});

test('verifySignature accepts fresh SHA-512 and legacy SHA-256, bare or prefixed', () => {
  const raw = Buffer.from('{}');
  const ts = String(NOW);
  // sign() defaults to SHA-512 and matches the independent wire format.
  assert.equal(sign(SECRET, ts, raw), hmac('sha512', ts, raw));
  assert.equal(sign(SECRET, ts, raw, 'sha256'), hmac('sha256', ts, raw));
  assert.ok(verifySignature(SECRET, ts, raw, hmac('sha512', ts, raw), NOW));
  assert.ok(verifySignature(SECRET, ts, raw, `sha512=${hmac('sha512', ts, raw)}`, NOW));
  assert.ok(verifySignature(SECRET, ts, raw, hmac('sha256', ts, raw), NOW));
  assert.ok(verifySignature(SECRET, ts, raw, `sha256=${hmac('sha256', ts, raw)}`, NOW));
});

test('verifySignature rejects wrong, mismatched, malformed and stale signatures', () => {
  const raw = Buffer.from('{}');
  const ts = String(NOW);
  // Right length, wrong value (both algorithms), and tampered body.
  assert.ok(!verifySignature(SECRET, ts, raw, '0'.repeat(128), NOW));
  assert.ok(!verifySignature(SECRET, ts, raw, '0'.repeat(64), NOW));
  assert.ok(!verifySignature(SECRET, ts, Buffer.from('{"x":1}'), hmac('sha512', ts, raw), NOW));
  assert.ok(!verifySignature(SECRET, ts, Buffer.from('{"x":1}'), hmac('sha256', ts, raw), NOW));
  // Prefix/length mismatch, unknown prefix, non-hex and empty fail closed.
  assert.ok(!verifySignature(SECRET, ts, raw, `sha256=${hmac('sha512', ts, raw)}`, NOW));
  assert.ok(!verifySignature(SECRET, ts, raw, `sha512=${hmac('sha256', ts, raw)}`, NOW));
  assert.ok(!verifySignature(SECRET, ts, raw, `sha1=${hmac('sha512', ts, raw)}`, NOW));
  assert.ok(!verifySignature(SECRET, ts, raw, 'z'.repeat(128), NOW));
  assert.ok(!verifySignature(SECRET, ts, raw, '', NOW));
  assert.ok(!verifySignature(SECRET, ts, raw, undefined, NOW));
  // Stale (and future) timestamps rejected for both algorithms, even when
  // the signature itself is valid for that timestamp.
  for (const algorithm of ['sha512', 'sha256']) {
    const stale = String(NOW - 301);
    assert.ok(!verifySignature(SECRET, stale, raw, hmac(algorithm, stale, raw), NOW));
    const future = String(NOW + 301);
    assert.ok(!verifySignature(SECRET, future, raw, hmac(algorithm, future, raw), NOW));
    const edge = String(NOW - 300);
    assert.ok(verifySignature(SECRET, edge, raw, hmac(algorithm, edge, raw), NOW));
  }
});
