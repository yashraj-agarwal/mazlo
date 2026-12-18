import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite;
let handleContact;
const originalFetch = globalThis.fetch;
const originalKey = process.env.RESEND_API_KEY;
const originalSender = process.env.NOTIFICATION_FROM_EMAIL;
const accepted = () => new Response('{"id":"test-email-id"}');
const visitor = { name: 'Test Visitor', email: 'visitor@example.com' };
const enquiry = { ...visitor, service: 'web-development', package: 'business-website', message: 'We need a website for a design studio.' };

before(async () => {
  vite = await createServer({
    configFile: false, envDir: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  ({ handleContact } = await vite.ssrLoadModule('/src/server/contact-request.ts'));
  process.env.RESEND_API_KEY = 'test-only-key';
  process.env.NOTIFICATION_FROM_EMAIL = 'forms@example.com';
});
after(async () => {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = originalKey;
  if (originalSender === undefined) delete process.env.NOTIFICATION_FROM_EMAIL;
  else process.env.NOTIFICATION_FROM_EMAIL = originalSender;
  await vite?.close();
});

function submit(kind, fields, accept = 'application/json') {
  const request = new Request(`http://localhost/api/${kind}/`, {
    method: 'POST', headers: { Accept: accept }, body: new URLSearchParams(fields),
  });
  return handleContact(request, 'local-test', kind);
}

test('enquiry forwards the package and visitor reply address to Mazlo', async () => {
  const sent = [];
  globalThis.fetch = async (url, options) => {
    sent.push(JSON.parse(options.body));
    assert.equal(url, 'https://api.resend.com/emails');
    return accepted();
  };
  const result = await submit('enquiry', enquiry);
  assert.equal(result.status, 200);
  assert.equal((await result.json()).status, 'sent');
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, ['everything@mazlo.co.in']);
  assert.equal(sent[0].reply_to, visitor.email);
  assert.match(sent[0].text, /Package: Business Website/);
  assert.match(sent[0].text, /We need a website/);
});

test('call requests include the preferred date and report pending confirmation', async () => {
  let sent;
  globalThis.fetch = async (_url, options) => {
    sent = JSON.parse(options.body);
    return accepted();
  };
  const result = await submit('booking', { ...visitor, date: '2099-03-02', time: '1–3 PM' });
  assert.equal(result.status, 200);
  assert.match((await result.json()).message, /email you to confirm/);
  assert.match(sent.text, /Preferred date: 2099-03-02/);
  assert.match(sent.text, /Preferred time \(IST\): 1–3 PM/);
});

test('invalid dates and the spam trap never send email', async () => {
  let attempts = 0;
  globalThis.fetch = async () => { attempts++; return accepted(); };
  assert.equal((await submit('booking', { ...visitor, date: '2099-02-30' })).status, 422);
  assert.equal((await submit('enquiry', { ...enquiry, website: 'filled' })).status, 400);
  assert.equal(attempts, 0);
});

test('provider rejection reports failure and offers the direct email fallback', async () => {
  globalThis.fetch = async () => new Response('{}', { status: 422 });
  const result = await submit('enquiry', enquiry, 'text/html');
  assert.equal(result.status, 503);
  const html = await result.text();
  assert.match(html, /couldn’t confirm delivery/);
  assert.match(html, /mailto:everything@mazlo\.co\.in/);
});

test('transient provider errors reuse the same idempotency key', async () => {
  const keys = [];
  globalThis.fetch = async (_url, options) => {
    keys.push(options.headers['Idempotency-Key']);
    return keys.length === 1 ? new Response('{}', { status: 503 }) : accepted();
  };
  const result = await submit('enquiry', enquiry);
  assert.equal(result.status, 200);
  assert.equal(keys.length, 2);
  assert.ok(keys[0]);
  assert.equal(keys[0], keys[1]);
});

test('missing credentials return an error without calling the provider', async () => {
  delete process.env.RESEND_API_KEY;
  let attempts = 0;
  globalThis.fetch = async () => { attempts++; return accepted(); };
  try {
    const result = await submit('booking', { ...visitor, date: '2099-03-02' });
    assert.equal(result.status, 503);
    assert.equal(attempts, 0);
  } finally {
    process.env.RESEND_API_KEY = 'test-only-key';
  }
});
