import { createHash } from 'node:crypto';
import identity from '../data/site-identity.json';

type Notification = { subject: string; replyTo: string; text: string };

export async function sendContactNotification({ subject, replyTo, text }: Notification) {
  const apiKey = (process.env.RESEND_API_KEY || import.meta.env.RESEND_API_KEY)?.trim();
  const from = (process.env.NOTIFICATION_FROM_EMAIL || import.meta.env.NOTIFICATION_FROM_EMAIL)?.trim();
  if (!apiKey || !from) {
    console.error('Contact email delivery is missing its Resend key or verified sender.');
    return false;
  }

  const body = JSON.stringify({ from, to: [identity.email], subject, reply_to: replyTo, text });
  const key = 'contact/' + createHash('sha256').update(body).digest('hex');
  let failure: number | string = 'network error or timeout';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 500));
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
      });
      await response.body?.cancel().catch(() => {});
      if (response.ok) return true;
      failure = response.status;
      if (response.status < 500 && ![409, 429].includes(response.status)) break;
    } catch {
      failure = 'network error or timeout';
    }
  }
  console.error('Contact email delivery could not be confirmed.', failure);
  return false;
}
