type Lead = { name: string; email: string; business: string; trade: string; message: string };

/** Saves a lead to the Mazlo leads API (shown on /admin.html). Optional: does nothing unless LEADS_ENDPOINT is set. */
export async function saveLead(lead: Lead) {
  const endpoint = (process.env.LEADS_ENDPOINT || import.meta.env.LEADS_ENDPOINT)?.trim();
  if (!endpoint) return;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead),
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    await response.body?.cancel().catch(() => {});
    if (!response.ok) console.error('Lead could not be saved.', response.status);
  } catch {
    console.error('Lead could not be saved: network error or timeout.');
  }
}
