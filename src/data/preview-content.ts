export const plans = [
  {
    id: 'essential-website', title: 'Essential Website', action: 'Discuss website',
    price: { inr: '14,490', usd: '290' }, service: 'web-development',
    items: ['3–5 mobile-friendly pages', 'Layouts adapted to your brand', 'Click-to-call, WhatsApp or email links', 'Launch on your domain', 'One consolidated revision round'],
    note: 'You supply the logo, copy and images.', featured: false,
  },
  {
    id: 'business-website', title: 'Business Website', action: 'Discuss website',
    price: { inr: '28,990', usd: '490' }, service: 'web-development',
    items: ['5–7 mobile-friendly pages', 'Contact form with email delivery, spam protection and confirmation', 'On-page SEO, sitemap and social previews', 'Basic analytics and enquiry tracking', 'Copy cleanup and image optimisation', 'Two consolidated revision rounds'],
    featured: true,
  },
  {
    id: 'website-admin-portal', title: 'Website + Admin Portal', action: 'Discuss admin portal',
    price: { inr: '47,790', usd: '890' }, service: 'web-development',
    items: ['8–10 public pages with Business Website features', 'CMS for up to two content types', 'Enquiry admin portal with one admin role', 'Review enquiries, update statuses and export CSVs', 'Google Search Console and sitemap submission', 'Admin walkthrough and two consolidated revision rounds'],
    featured: false,
  },
  {
    id: 'custom-business-software', title: 'Custom Business Software', action: 'Request a quote',
    service: 'custom-software',
    items: ['CRM, ERP or billing systems', 'Integrations and workflow automation', 'Scope, roles and data migration agreed upfront', 'Testing and handover'],
    note: 'Quoted after discovery.', featured: false,
  },
];

export const caseStories = {
  tourplanner: {
    need: 'Help travellers explore bespoke holidays before they get in touch.',
    approach: 'Use destination photography and sample itineraries to make a tailor-made trip easier to picture.',
    delivery: 'Destination pages, signature journeys and direct email and WhatsApp enquiries.',
  },
  'universal-systems': {
    need: 'Explain the distributor’s coverage and brand relationships to retailers and manufacturers.',
    approach: 'Organise the site around brands, regional reach and partnership enquiries.',
    delivery: 'Brand profiles, a regional coverage map and clear contact paths for potential partners.',
  },
  luxore: {
    need: 'Give shoppers a clear way to browse a multi-brand fashion catalogue.',
    approach: 'Use collection landing pages and campaign imagery to help visitors find relevant products.',
    delivery: 'A digital showroom with category navigation and direct WhatsApp enquiries.',
  },
};


export type ReviewLocation = 'assam' | 'bengaluru' | 'dubai' | 'saudi-arabia';

interface Review {
  quote: string;
  name: string;
  attribution: string;
  company?: string;
  location?: ReviewLocation;
  image?: string;
}

// Add client-approved quotes and attribution here.
export const reviews: Review[] = [];

// Preview copy and portraits. Approved reviews with a location take their place on the globe.
export const globeSampleReviews = {
  assam: {
    name: 'Anika Das',
    attribution: 'Operations Lead',
    company: 'Alderline Distribution',
    quote: 'Our team finally has one place to check orders and follow-ups. The handover made it easy to get everyone started.',
    image: '/testimonial-samples/assam.webp',
  },
  bengaluru: {
    name: 'Rohan Mehta',
    attribution: 'Product Lead',
    company: 'Juniperfield Labs',
    quote: 'Seeing a working prototype early helped us make better decisions about what to build. We could try the flow and give specific feedback.',
    image: '/testimonial-samples/bengaluru.webp',
  },
  dubai: {
    name: 'Maya Rahman',
    attribution: 'Founder',
    company: 'Dune & Loom Studio',
    quote: 'The new site makes it much easier to explain what we offer. I can share one link and let customers find the right service before they call.',
    image: '/testimonial-samples/dubai.webp',
  },
  'saudi-arabia': {
    name: 'Omar Khalid',
    attribution: 'Commercial Director',
    company: 'Meridian Yard Equipment',
    quote: 'Customers can now browse the catalogue in their own language and request a quote from the product page. That saves us a lot of back and forth.',
    image: '/testimonial-samples/saudi-arabia.webp',
  },
} satisfies Record<ReviewLocation, Review>;

export const faqs = [
  ['How long does a project take?', 'The timeline depends on scope, content readiness and feedback. We agree on dates for design, development and launch in the proposal.'],
  ['Can you work with my existing site or tools?', 'Yes. We can start with a focused review and recommend which parts to keep, improve or replace.'],
  ['How do payments work for Indian and international clients?', 'Your proposal sets the billing currency, payment method and milestones. We agree on these before work starts.'],
  ['How many rounds of revisions are included?', 'Essential Website includes one consolidated round. Business Website and Website + Admin Portal include two. For custom software, feedback and acceptance milestones are agreed in the proposal.'],
  ['Who supplies the copy and images?', 'Essential Website uses your supplied copy, images and logo. Business Website and Website + Admin Portal include copy cleanup and image optimisation. We can quote separately for writing, sourcing or migration.'],
  ['Who owns the website and source code?', 'The proposal identifies the code, files and accounts included in handover. Any third-party themes, fonts or software retain their own licence terms.'],
  ['Are hosting and subscriptions included?', 'Hosting, domains, third-party subscriptions and applicable taxes are separate. We identify recurring costs in the proposal.'],
  ['What if the scope changes?', 'We explain the effect on budget and timing and ask you to agree to the change before we start that work.'],
  ['Can you support the project after launch?', 'We agree on launch support and handover in the proposal. Ongoing maintenance and improvements can be quoted separately.'],
  ['What happens on the discovery call?', 'We spend 20 minutes discussing the goal, current setup and budget. You leave with a recommendation on what to build first and what we need to prepare a quote.'],
];
