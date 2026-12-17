import type { APIRoute } from 'astro';
import { budgetOptions, contactMethods, serviceOptions, validateEnquiry } from '../../data/enquiry';
import { plans } from '../../data/preview-content';
import { allowAttempt, readForm, UUID_V4 } from '../../server/contact-request';
import { saveEnquiry } from '../../server/contact-store';
import { sendContactNotification } from '../../server/contact-notification';

export const prerender = false;

type Result = { message: string; status?: 'sent'; errors?: Record<string, string> };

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
  if (!allowAttempt('enquiry:' + clientAddress)) {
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
  const success = async () => {
    await sendContactNotification({
      key: 'enquiry/' + id,
      subject: 'New Veyraform project enquiry',
      replyTo: fields.email,
      text: [
        `Name: ${fields.name}`,
        `Business email: ${fields.email}`,
        fields.company && `Company: ${fields.company}`,
        `Service: ${serviceOptions.find(({ value }) => value === fields.service)?.label ?? fields.service}`,
        fields.budget && `Budget: ${budgetOptions.find(({ value }) => value === fields.budget)?.label ?? fields.budget}`,
        `Preferred contact: ${contactMethods.find(({ value }) => value === fields.method)?.label ?? fields.method}`,
        fields.phone && `Phone: ${fields.phone}`,
      ].filter(Boolean).join('\n') + '\n\n' + fields.message,
    });
    return reply(
      { status: 'sent', message: 'Your enquiry has been submitted. Thanks for telling us about your project.' },
      200,
    );
  };

  try {
    if (!endpoint) {
      await saveEnquiry(id, fields);
      return success();
    }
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
    return success();
  } catch {
    return reply({ message: 'We couldn’t confirm delivery. Please try again in a moment.' }, 502);
  }
};
