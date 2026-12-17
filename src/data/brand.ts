export const brand = {
  name: 'Mazlo',
  logo: '/brand/mazlo-thin-icon.png',
  wordmark: '/brand/mazlo-wordmark.svg',
  symbolAccent: '/brand/mazlo-coral-symbol.svg',
  symbolOnDark: '/brand/mazlo-thin-symbol-white.svg',
  tagline: 'Software for the way you work.',
  description:
    'An independent software engineering studio building websites, business systems and automation for growing teams.',
  domain: import.meta.env.SITE,
  socialCard: '/social-card.jpg',
  email: import.meta.env.PUBLIC_CONTACT_EMAIL?.trim() || 'hello@mazlo.example',
  phone: import.meta.env.PUBLIC_CONTACT_PHONE?.trim() || '',
  socials: [
    { label: 'LinkedIn', url: '' },
    { label: 'GitHub', url: '' },
  ],
  cta: { label: 'Start a project', url: '/contact/' },
};

export const navigation = [
  { label: 'Services', url: '/services/' },
  { label: 'Products', url: '/#products' },
  { label: 'Designs', url: '/designs/' },
  { label: 'Pricing', url: '/#pricing' },
  { label: 'About', url: '/about/' },
];
