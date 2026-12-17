import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyMetaSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`);
  const received = Buffer.from(signature);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function extractTextMessage(message: any): string {
  return String(message?.text?.body || message?.button?.text || message?.interactive?.button_reply?.title || `[${message?.type || 'message'}]`).slice(0, 5000);
}
