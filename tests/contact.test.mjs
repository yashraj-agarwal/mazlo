import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite;
let handleContact;
const originalFetch = globalThis.fetch;
const accepted = () => new Response('{"ok":true}');
const visitor = { name: 'Test Visitor', email: 'visitor@example.com' };
const enquiry = { ...visitor, service: 'web-development', package: 'business-website', message: 'We need a website for a design studio.' };

before(async () => {
  vite = await createServer({
    configFile: false, envDir: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  ({ handleContact } = await vite.ssrLoadModule('/src/server/contact-request.ts'));
});
after(async () => {
  globalThis.fetch = originalFetch;
  await vite?.close();
});

function submit(kind, fields, accept = 'application/json') {
  const request = new Request(`http://localhost/api/${kind}/`, {
    method: 'POST', headers: { Accept: accept }, body: new URLSearchParams(fields),
  });
  return handleContact(request, 'local-test', kind);
}

test('enquiry is saved to the leads API with the package and visitor email', async () => {
  const saved = [];
  globalThis.fetch = async (url, options) => {
    saved.push({ url, lead: JSON.parse(options.body) });
    return accepted();
  };
  const result = await submit('enquiry', enquiry);
  assert.equal(result.status, 200);
  assert.equal((await result.json()).status, 'sent');
  assert.equal(saved.length, 1);
  assert.match(saved[0].url, /lambda-url\..*\.on\.aws/);
  assert.equal(saved[0].lead.email, visitor.email);
  assert.equal(saved[0].lead.business, 'Project enquiry');
  assert.match(saved[0].lead.message, /Package: Business Website/);
  assert.match(saved[0].lead.message, /We need a website/);
});

test('call requests include the preferred date and report pending confirmation', async () => {
  let saved;
  globalThis.fetch = async (_url, options) => {
    saved = JSON.parse(options.body);
    return accepted();
  };
  const result = await submit('booking', { ...visitor, date: '2099-03-02', time: '1–3 PM' });
  assert.equal(result.status, 200);
  assert.match((await result.json()).message, /email you to confirm/);
  assert.match(saved.message, /Preferred date: 2099-03-02/);
  assert.match(saved.message, /Preferred time \(IST\): 1–3 PM/);
});

test('invalid dates and the spam trap never save anything', async () => {
  let attempts = 0;
  globalThis.fetch = async () => { attempts++; return accepted(); };
  assert.equal((await submit('booking', { ...visitor, date: '2099-02-30' })).status, 422);
  assert.equal((await submit('enquiry', { ...enquiry, website: 'filled' })).status, 400);
  assert.equal(attempts, 0);
});

test('a rejected save reports failure and offers the direct email fallback', async () => {
  globalThis.fetch = async () => new Response('{}', { status: 400 });
  const result = await submit('enquiry', enquiry, 'text/html');
  assert.equal(result.status, 503);
  const html = await result.text();
  assert.match(html, /couldn’t confirm delivery/);
  assert.match(html, /mailto:everything@mazlo\.co\.in/);
});

test('a transient server error is retried once', async () => {
  let calls = 0;
  globalThis.fetch = async () => (++calls === 1 ? new Response('{}', { status: 503 }) : accepted());
  const result = await submit('enquiry', enquiry);
  assert.equal(result.status, 200);
  assert.equal(calls, 2);
});
