import type { APIRoute } from 'astro';
import { validateEnquiry } from '../../data/enquiry';
import { plans } from '../../data/preview-content';

export const prerender = false;

const MAX_BYTES = 16_384;
const WINDOW = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const UUID_V4 = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const attempts = new Map<string, { count: number; expires: number }>();

function allowAttempt(client: string) {
  const now = Date.now();
  const prior = attempts.get(client);
  if (prior && prior.expires > now) {
    if (prior.count >= MAX_ATTEMPTS) return false;
    prior.count++;
    return true;
  }
  if (attempts.size >= 4096) {
    for (const [key, record] of attempts) if (record.expires <= now) attempts.delete(key);
    if (attempts.size >= 4096) return false;
  }
  attempts.set(client, { count: 1, expires: now + WINDOW });
  return true;
}

async function readForm(request: Request) {
  if (Number(request.headers.get('content-length')) > MAX_BYTES || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return new URLSearchParams(text + decoder.decode());
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

type Result = { message: string; status?: 'sent' | 'preview'; errors?: Record<string, string> };

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const json = request.headers.get('accept')?.includes('application/json');
  const reply = (body: Result, status: number, extraHeaders: HeadersInit = {}) => {
    const headers = new Headers(extraHeaders);
    headers.set('Cache-Control', 'no-store');
    if (json) return Response.json(body, { status, headers });

    headers.set('Content-Type', 'text/html; charset=utf-8');
    const escape = (value: string) =>
      value.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char] ?? char);
    const errors = Object.values(body.errors ?? {})
      .map((error) => '<li>' + escape(error) + '</li>')
      .join('');
    return new Response(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Project enquiry</title>' +
      '<body style="font:1rem system-ui;background:#efefef;color:#19191d;max-width:40rem;margin:4rem auto;padding:1rem"><main><h1>Project enquiry</h1><p>' +
        escape(body.message) +
        '</p>' +
        (errors ? '<ul>' + errors + '</ul>' : '') +
        '<p><a style="color:#9a291e" href="/contact/">Return to the enquiry form</a></p></main></body></html>',
      { status, headers },
    );
  };

  const contentType = request.headers.get('content-type')?.split(';')[0].trim();
  if (contentType !== 'application/x-www-form-urlencoded') {
    return reply({ message: 'This submission format is unsupported.' }, 415);
  }
  if (!allowAttempt(clientAddress)) {
    return reply({ message: 'Too many attempts. Wait a few minutes before trying again.' }, 429, {
      'Retry-After': '600',
    });
  }

  let input: URLSearchParams | null;
  try {
    input = await readForm(request);
  } catch {
    return reply({ message: 'The request could not be read. Please try again.' }, 400);
  }
  if (!input)
    return reply(
      { message: 'The submission was too large. Shorten your project description and try again.' },
      413,
    );
  if (input.get('website')) return reply({ message: 'This submission could not be accepted.' }, 400);
  const { fields, errors } = validateEnquiry(input);
  if (Object.keys(errors).length)
    return reply({ message: 'Check the highlighted fields and try again.', errors }, 422);
  const submissionId = input.get('submissionId') ?? '';
  const plan = plans.find((item) => item.id === input.get('package') && item.service === fields.service);
  if (plan) fields.message = `Selected package: ${plan.title}\n\n${fields.message}`;
  const id = UUID_V4.test(submissionId) ? submissionId : crypto.randomUUID();

  const endpoint =
    process.env.ENQUIRY_WEBHOOK_URL || (import.meta.env.DEV ? import.meta.env.ENQUIRY_WEBHOOK_URL : '');
  const token =
    process.env.ENQUIRY_WEBHOOK_TOKEN ||
    (import.meta.env.DEV ? import.meta.env.ENQUIRY_WEBHOOK_TOKEN : '');
  if (!endpoint) {
    if (import.meta.env.DEV)
      return reply(
        {
          status: 'preview',
          message:
            'Preview only. Your enquiry passed validation. Delivery requires a configured webhook.',
        },
        200,
      );
    return reply(
      { message: 'Online enquiries are currently unavailable. Please try again later.' },
      503,
    );
  }

  try {
    const receiver = new URL(endpoint);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(receiver.hostname);
    if (
      receiver.protocol !== 'https:' &&
      !(import.meta.env.DEV && local && receiver.protocol === 'http:')
    ) {
      return reply(
        { message: 'Online enquiries are currently unavailable. Please try again later.' },
        503,
      );
    }
    const headers = new Headers({ 'Content-Type': 'application/json', 'Idempotency-Key': id });
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const response = await fetch(receiver, {
      method: 'POST',
      headers,
      body: JSON.stringify({ id, receivedAt: new Date().toISOString(), ...fields }),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok)
      return reply({ message: 'We couldn’t confirm delivery. Please try again in a moment.' }, 502);
    return reply(
      {
        status: 'sent',
        message: 'Your enquiry has been submitted. Thanks for telling us about your project.',
      },
      200,
    );
  } catch {
    return reply({ message: 'We couldn’t confirm delivery. Please try again in a moment.' }, 502);
  }
};
