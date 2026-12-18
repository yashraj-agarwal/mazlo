import { services } from './services';

export const serviceOptions = services
  .filter(({ contactService }) => !contactService)
  .map(({ slug, title }) => ({ value: slug, label: title }));
