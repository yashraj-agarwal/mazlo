export const plans = [
  {
    title: 'Launch page', desc: 'One page for a new offer, business or campaign.',
    inr: '18,000', usd: '450', service: 'web-development',
    items: ['One page for a single offer', 'Your branding, copy and images', 'One enquiry or booking link', 'One round of revisions'],
    note: 'Best when your content is ready.', featured: false,
  },
  {
    title: 'Custom website', desc: 'A site designed around how customers choose you.',
    inr: '42,000', usd: '950', service: 'web-development',
    items: ['Up to five core pages', 'Custom responsive design', 'Enquiry flow and basic SEO', 'Two rounds of revisions'],
    note: 'Stores and advanced integrations are quoted separately.', featured: true,
  },
  {
    title: 'Custom software', desc: 'A portal, dashboard or tool built around your workflow.',
    inr: '1,25,000', usd: '3,000', service: 'custom-software',
    items: ['Workflow and scope discovery', 'One core user journey', 'Agreed roles and integrations', 'Testing and handover'],
    note: 'Larger builds are scoped after discovery.', featured: false,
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
  ['How many rounds of revisions are included?', 'The launch page includes one round and the custom website includes two. For software projects, feedback and acceptance milestones are set in the proposal.'],
  ['Who supplies the copy and images?', 'The launch package uses your supplied content and brand assets. We can scope copywriting, asset sourcing or content migration separately.'],
  ['Who owns the website and source code?', 'The proposal identifies the code, files and accounts included in handover. Any third-party themes, fonts or software retain their own licence terms.'],
  ['Are hosting and subscriptions included?', 'Hosting, domains, third-party subscriptions and applicable taxes are separate. We identify recurring costs in the proposal.'],
  ['What if the scope changes?', 'We explain the effect on budget and timing and ask you to agree to the change before we start that work.'],
  ['Can you support the project after launch?', 'We agree on launch support and handover in the proposal. Ongoing maintenance and improvements can be quoted separately.'],
  ['What happens on the discovery call?', 'We spend 20 minutes discussing the goal, current setup and budget. You leave with a recommendation on what to build first and what we need to prepare a quote.'],
];
