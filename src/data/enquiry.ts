import { services } from './services';

export const enquiryEmailKey = 'veyraform-enquiry-email';

export const serviceOptions = [
  ...services.filter(({ contactService }) => !contactService).map(({ slug, title }) => ({ value: slug, label: title })),
  { value: 'not-sure', label: 'I’m still exploring' },
];
export const budgetOptions = [
  { value: 'inr-under-40000', label: 'INR · Under ₹40,000' },
  { value: 'inr-40000-125000', label: 'INR · ₹40,000–₹1,25,000' },
  { value: 'inr-125000-plus', label: 'INR · Over ₹1,25,000' },
  { value: 'usd-under-1000', label: 'USD · Under $1,000' },
  { value: 'usd-1000-3000', label: 'USD · $1,000–$3,000' },
  { value: 'usd-3000-plus', label: 'USD · Over $3,000' },
  { value: 'to-discuss', label: 'Let’s discuss' },
];
const legacyBudgetOptions = [
  { value: 'under-5000', label: 'Under USD $5,000' },
  { value: '5000-15000', label: 'USD $5,000–$15,000' },
  { value: '15000-40000', label: 'USD $15,000–$40,000' },
  { value: '40000-plus', label: 'USD $40,000+' },
];
export const contactMethods = [
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'whatsapp', label: 'WhatsApp' },
];

export function validateEnquiry(input: URLSearchParams) {
  const read = (field: string) => input.get(field)?.trim() ?? '';
  const fields = {
    name: read('name'),
    email: read('email'),
    company: read('company'),
    service: read('service'),
    budget: read('budget'),
    message: read('message'),
    method: read('method'),
    phone: read('phone'),
  };
  const errors: Partial<Record<keyof typeof fields, string>> = {};
  const listed = (options: { value: string }[], value: string) =>
    options.some((option) => option.value === value);
  if (fields.name.length < 2 || fields.name.length > 100)
    errors.name = 'Enter a name between 2 and 100 characters.';
  if (fields.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))
    errors.email = 'Enter a valid business email address.';
  if (fields.company.length > 120) errors.company = 'Enter a company name of up to 120 characters.';
  if (!listed(serviceOptions, fields.service))
    errors.service = 'Select a service or choose “I’m still exploring”.';
  if (fields.budget && !listed(budgetOptions, fields.budget) && !listed(legacyBudgetOptions, fields.budget))
    errors.budget = 'Select a budget range from the list.';
  if (fields.message.length < 20 || fields.message.length > 3000)
    errors.message = 'Describe your project in 20 to 3,000 characters.';
  if (!listed(contactMethods, fields.method)) errors.method = 'Select a contact method.';
  const phoneDigits = fields.phone.replace(/\D/g, '').length;
  const validPhone = /^\+?[\d ().-]{7,24}$/.test(fields.phone) && phoneDigits >= 7 && phoneDigits <= 15;
  if ((fields.method !== 'email' || fields.phone) && !validPhone)
    errors.phone = 'Enter a phone number with the country code.';
  return { fields, errors };
}
