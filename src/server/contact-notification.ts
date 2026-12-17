type Notification = {
  key: string;
  subject: string;
  replyTo: string;
  text: string;
};

export async function sendContactNotification({ key, subject, replyTo, text }: Notification) {
  const apiKey = (process.env.RESEND_API_KEY || import.meta.env.RESEND_API_KEY)?.trim();
  const from = (process.env.NOTIFICATION_FROM_EMAIL || import.meta.env.NOTIFICATION_FROM_EMAIL)?.trim();
  const to = (process.env.NOTIFICATION_TO_EMAIL || import.meta.env.NOTIFICATION_TO_EMAIL)?.trim();
  if (!apiKey && !from) return;
  if (!apiKey || !from || !to) {
    console.error('Contact email notifications are missing configuration.');
    return;
  }

  const body = JSON.stringify({ from, to: [to], subject, reply_to: replyTo, text });
  let lastFailure: number | string = 'network error or timeout';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 1000));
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
        signal: AbortSignal.timeout(1800),
      });
      await response.body?.cancel();
      if (response.ok) {
        console.info('Contact notification accepted by Resend.', key);
        return;
      }
      lastFailure = response.status;
      if (response.status < 500 && ![409, 429].includes(response.status)) break;
    } catch {
      lastFailure = 'network error or timeout';
    }
  }
  console.error('Contact notification could not be sent.', key, lastFailure);
}
