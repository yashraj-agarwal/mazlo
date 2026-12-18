import identity from '../data/site-identity.json';

type Lead = { name: string; email: string; business: string; trade: string; message: string };

/** Saves a lead to the Mazlo leads API (AWS Lambda + DynamoDB, shown on /admin.html). Returns true once it is stored. */
export async function saveLead(lead: Lead) {
  const body = JSON.stringify(lead);
  let failure: number | string = 'network error or timeout';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 500));
    try {
      const response = await fetch(identity.leadsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
      });
      await response.body?.cancel().catch(() => {});
      if (response.ok) return true;
      failure = response.status;
      if (response.status < 500) break;
    } catch {
      failure = 'network error or timeout';
    }
  }
  console.error('Lead could not be saved.', failure);
  return false;
}
