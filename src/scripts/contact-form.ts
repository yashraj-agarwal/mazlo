import { bookingDate } from '../data/booking';
import { plans } from '../data/preview-content';

const query = new URLSearchParams(location.search);
for (const form of document.querySelectorAll<HTMLFormElement>('[data-contact-form]')) {
  const status = form.querySelector<HTMLElement>('[data-contact-status]');
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!status || !submit) continue;

  const date = form.querySelector<HTMLInputElement>('input[type="date"]');
  if (date) {
    const updateMinimum = () => { date.min = bookingDate(); };
    updateMinimum();
    date.addEventListener('focus', updateMinimum);
  }

  const service = form.querySelector<HTMLSelectElement>('select[name="service"]');
  const packageInput = form.querySelector<HTMLInputElement>('input[name="package"]');
  const packageSummary = form.querySelector<HTMLElement>('[data-package-summary]');
  if (service && packageInput && packageSummary) {
    const plan = plans.find(({ id }) => id === query.get('package'));
    const requested = plan?.service ?? query.get('service');
    if (requested && [...service.options].some(({ value }) => value === requested)) {
      service.value = requested;
      service.selectedOptions[0].defaultSelected = true;
    }
    const updatePackage = () => {
      const matches = plan && plan.service === service.value;
      packageInput.value = matches ? plan.id : '';
      packageSummary.hidden = !matches;
      packageSummary.textContent = matches ? `Selected package: ${plan.title}` : '';
    };
    service.addEventListener('change', updatePackage);
    form.addEventListener('reset', () => queueMicrotask(updatePackage));
    updatePackage();
  }

  const label = submit.textContent;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const body = new URLSearchParams();
    new FormData(form).forEach((value, key) => { if (typeof value === 'string') body.append(key, value); });
    submit.disabled = true;
    submit.textContent = 'Sending…';
    status.textContent = '';
    try {
      const response = await fetch(form.action, {
        method: 'POST', headers: { Accept: 'application/json' }, body,
        signal: AbortSignal.timeout(12_000),
      });
      const result = await response.json();
      if (typeof result.message !== 'string') throw new Error('Missing response');
      status.textContent = result.message;
      const sent = response.ok && result.status === 'sent';
      status.dataset.state = sent ? 'success' : 'error';
      if (sent) form.reset();
    } catch {
      status.textContent = 'We couldn’t confirm delivery. Try again or use the email link below.';
      status.dataset.state = 'error';
    } finally {
      submit.disabled = false;
      submit.textContent = label;
      status.focus();
    }
  });
}
