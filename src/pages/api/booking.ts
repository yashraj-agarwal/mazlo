import type { APIRoute } from 'astro';
import { bookingDate, bookingDates, bookingSlots, bookingTime, bookingTimeZone } from '../../data/booking';
import { allowAttempt, readForm, UUID_V4 } from '../../server/contact-request';
import { bookedSlots, reserveCall } from '../../server/contact-store';
import { sendContactNotification } from '../../server/contact-notification';

export const prerender = false;

const reply = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const unavailable = () =>
  reply({ message: 'Online booking is temporarily unavailable. Please try again or send an enquiry.' }, 503);

export const GET: APIRoute = async ({ url }) => {
  const date = url.searchParams.get('date') ?? '';
  const now = new Date();
  if (!bookingDates(now).includes(date)) return reply({ message: 'Choose a date shown in the calendar.' }, 400);
  const slots = bookingSlots(date);
  try {
    const taken = await bookedSlots(slots[0], slots[slots.length - 1]);
    return reply({ slots: slots.filter((slot) => Date.parse(slot) > Date.now() && !taken.has(slot)) });
  } catch {
    return unavailable();
  }
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/x-www-form-urlencoded')
    return reply({ message: 'This submission format is unsupported.' }, 415);
  if (!allowAttempt('booking:' + clientAddress))
    return reply({ message: 'Too many booking attempts. Wait a few minutes before trying again.' }, 429);

  const input = await readForm(request).catch(() => null);
  if (!input || input.get('website')) return reply({ message: 'This booking could not be accepted.' }, 400);
  const name = input.get('name')?.trim() ?? '';
  const email = input.get('email')?.trim() ?? '';
  const slot = input.get('slot') ?? '';
  const id = input.get('submissionId') ?? '';
  if (name.length < 2 || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return reply({ message: 'Enter your name and a valid email address.' }, 422);
  const start = new Date(slot);
  if (!UUID_V4.test(id) || !Number.isFinite(start.getTime()) || start.getTime() <= Date.now() ||
      !bookingDates().includes(bookingDate(start)) || !bookingSlots(bookingDate(start)).includes(slot))
    return reply({ message: 'That time is no longer available. Choose another time.' }, 409);

  try {
    if (!await reserveCall(id, slot, name, email))
      return reply({ message: 'That time was just booked. Choose another time.' }, 409);
    const date = new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'full', timeZone: bookingTimeZone,
    }).format(start);
    const time = bookingTime(slot);
    await sendContactNotification({
      key: 'booking/' + id,
      subject: `Veyraform booking · ${date}, ${time} IST`,
      replyTo: email,
      text: [
        'A discovery call has been booked.',
        '',
        `Name: ${name}`,
        `Email: ${email}`,
        `When: ${date} at ${time} IST`,
        '',
        'Reply to arrange the meeting link with the visitor.',
      ].join('\n'),
    });
    return reply({ slot }, 201);
  } catch {
    return unavailable();
  }
};
