import identity from '../data/site-identity.json';
import { bookingDate, callWindows } from '../data/booking';
import { serviceOptions } from '../data/enquiry';
import { plans } from '../data/preview-content';
import { sendContactNotification } from './contact-notification';
import { saveLead } from './lead-store';

const MAX_BYTES = 40 * 1024;
const WINDOW = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const attempts = new Map<string, { count: number; expires: number }>();
type ContactKind = 'enquiry' | 'booking';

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
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return null;
  if (!request.body) return new URLSearchParams();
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

export async function handleContact(request: Request, clientAddress: string, kind: ContactKind) {
  const booking = kind === 'booking';
  const anchor = booking ? '#book-a-call' : '#enquiry';
  const title = booking ? 'Discovery call request' : 'Project enquiry';
  const reply = (message: string, status: number) => {
    const headers = new Headers({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    if (status === 429) headers.set('Retry-After', String(WINDOW / 1000));
    if (request.headers.get('accept')?.includes('application/json')) {
      return Response.json({ message, ...(status === 200 && { status: 'sent' }) }, { status, headers });
    }
    headers.set('Content-Type', 'text/html; charset=utf-8');
    const safeMessage = message.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return new Response(
      `<!doctype html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Mazlo</title><body><main><h1>${title}</h1><p>${safeMessage}</p><p><a href="/contact/${anchor}">Back to contact</a> · <a href="mailto:${identity.email}">Email Mazlo</a></p></main></body></html>`,
      { status, headers },
    );
  };

  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return reply('This submission format is unsupported.', 415);
  }
  if (!allowAttempt(kind + ':' + clientAddress)) return reply('Too many attempts. Wait a few minutes and try again.', 429);

  let input;
  try {
    input = await readForm(request);
  } catch {
    return reply('We couldn’t read the form. Please try again.', 400);
  }
  if (!input) return reply('The submission is too large. Please shorten it and try again.', 413);
  if (input.get('website')) return reply('This submission could not be accepted.', 400);
  const read = (name: string) => input.get(name)?.trim() ?? '';
  const name = read('name');
  const email = read('email');
  if (name.length < 2 || name.length > 100 || /[\r\n]/.test(name) ||
      email.length > 254 || !/^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/.test(email)) {
    return reply('Enter your name and a valid email address.', 422);
  }

  let detail: string;
  let leadService = '';
  if (booking) {
    const date = read('date');
    const time = read('time');
    const parsed = new Date(date + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== date || date < bookingDate()) {
      return reply('Choose today or a future date in India time.', 422);
    }
    if (time && !callWindows.some((period) => period === time)) {
      return reply('Choose a preferred time from the list.', 422);
    }
    detail = `Preferred date: ${date}\nPreferred time (IST): ${time || 'Any time, 11 AM–5 PM'}\n\nReply to confirm a time with the visitor.`;
  } else {
    const message = read('message');
    if (message.length < 20 || message.length > 3000) {
      return reply('Describe your project in 20 to 3,000 characters.', 422);
    }
    const service = serviceOptions.find(({ value }) => value === read('service'));
    const plan = plans.find(({ id, service: planService }) => id === read('package') && planService === service?.value);
    leadService = service?.label ?? '';
    detail = [service && `Service: ${service.label}`, plan && `Package: ${plan.title}`, message].filter(Boolean).join('\n\n');
  }

  // Best effort: keep a copy in the leads database; never block the visitor on it.
  const saved = saveLead({ name, email, business: title, trade: leadService, message: detail });
  const sent = await sendContactNotification({
    subject: `Mazlo · ${title}`,
    replyTo: email,
    text: `Name: ${name}\nEmail: ${email}\n\n${detail}`,
  });
  await saved;
  if (!sent) return reply(`We couldn’t confirm delivery. Try again or email ${identity.email} directly.`, 503);
  return reply(booking ? 'Request sent. We’ll email you to confirm a time.' : 'Enquiry sent. We’ll reply by email.', 200);
}
