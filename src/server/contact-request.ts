const MAX_BYTES = 16_384;
const WINDOW = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;
export const UUID_V4 = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const attempts = new Map<string, { count: number; expires: number }>();

export function allowAttempt(client: string) {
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

export async function readForm(request: Request) {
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
