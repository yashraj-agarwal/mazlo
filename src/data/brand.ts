export const brand = {
  name: 'Veyraform',
  logo: '/mark.svg',
  tagline: 'Software for the way you work.',
  description:
    'An independent software engineering studio building websites, business systems and automation for growing teams.',
  domain: import.meta.env.SITE,
  socialCard: '/social-card.jpg',
  email: import.meta.env.PUBLIC_CONTACT_EMAIL?.trim() || 'hello@veyraform.example',
  phone: import.meta.env.PUBLIC_CONTACT_PHONE?.trim() || '',
  socials: [
    { label: 'LinkedIn', url: '' },
    { label: 'GitHub', url: '' },
  ],
  cta: { label: 'Start a project', url: '/contact/' },
};

export const navigation = [
  { label: 'Home', url: '/' },
  { label: 'Services', url: '/services/' },
  { label: 'Solutions', url: '/solutions/' },
  { label: 'Our work', url: '/work/' },
  { label: 'About', url: '/about/' },
  { label: 'Contact', url: '/contact/' },
];
