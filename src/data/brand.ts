import identity from './site-identity.json';

export const brand = {
  name: 'Mazlo',
  logo: '/brand/mazlo-thin-icon.png',
  wordmark: '/brand/mazlo-wordmark.svg',
  symbolAccent: '/brand/mazlo-coral-symbol.svg',
  symbolOnDark: '/brand/mazlo-thin-symbol-white.svg',
  description:
    'An independent software engineering studio building websites, business systems and automation for growing teams.',
  domain: identity.url,
  socialCard: '/social-card.jpg',
  email: identity.email,
  phone: import.meta.env.PUBLIC_CONTACT_PHONE?.trim() || '',
  socials: [
    { label: 'LinkedIn', url: '' },
    { label: 'GitHub', url: '' },
  ],
};
