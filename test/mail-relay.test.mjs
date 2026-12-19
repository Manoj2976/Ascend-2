import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createHandler, sign, validatePayload, verifySignature } from '../api/mail-relay.js';

const SECRET = 'test-secret-at-least-long';
const NOW = 1_767_000_000;

function mockReq(body, { timestamp = String(NOW), signature, method = 'POST' } = {}) {
  const raw = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const req = Readable.from([raw]);
  req.method = method;
  req.headers = {
    'x-ascend-timestamp': timestamp,
    'x-ascend-signature': signature ?? `sha256=${sign(SECRET, timestamp, raw)}`,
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

test('bad signature, stale timestamp and wrong method are rejected', async () => {
  const handler = createHandler({ env, now: () => NOW, sendMail: async () => { throw new Error('must not send'); } });
  let res = mockRes();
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

test('verifySignature accepts only fresh exact HMAC', () => {
  const raw = Buffer.from('{}');
  assert.ok(verifySignature(SECRET, String(NOW), raw, sign(SECRET, String(NOW), raw), NOW));
  assert.ok(!verifySignature(SECRET, String(NOW), Buffer.from('{"x":1}'), sign(SECRET, String(NOW), raw), NOW));
});
