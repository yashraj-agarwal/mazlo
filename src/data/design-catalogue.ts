export const designs = [
  { slug: 'halyard', name: 'Halyard', type: 'Software', description: 'A product landing page that puts the interface and the demo front and center.' },
  { slug: 'studio-process', name: 'Studio Process', type: 'Professional services', description: 'A studio site that explains how an engagement works from the first conversation to delivery.' },
  { slug: 'blossom-dusk', name: 'Blossom Dusk', type: 'Experiences', description: 'An atmospheric landing page for a destination, seasonal campaign or special event.' },
  { slug: 'florilegium', name: 'Florilegium', type: 'Lookbook', description: 'A dark, photography-led lookbook for a collection or creative brand.' },
  { slug: 'alto', name: 'Alto', type: 'Retail', description: 'A focused storefront direction for a single-origin coffee or a small product range.' },
  { slug: 'marginalia', name: 'Marginalia', type: 'Portfolio', description: 'An editorial portfolio for presenting selected work with space for project stories.' },
  { slug: 'callsign', name: 'Callsign', type: 'Media', description: 'A bold station homepage for programmes, presenters and listening links.' },
  { slug: 'onward', name: 'Onward', type: 'Events', description: 'A summit landing page that can bring together speakers, schedules and registration.' },
  { slug: 'fresco', name: 'Fresco', type: 'Publishing', description: 'An interview magazine layout for featured stories and a growing article archive.' },
];

export const designCover = (slug: string) => `/design-catalogue/${slug}.webp`;
