export type DemoKind = 'overview' | 'web' | 'pipeline' | 'workflow' | 'api' | 'mobile' | 'store' | 'whatsapp';

interface Service {
  slug: string;
  title: string;
  summary: string;
  introduction: string;
  icon: string;
  demo?: DemoKind;
  artwork?: 'admin' | 'design';
  contactService?: string;
  related?: { href: string; label: string };
  capabilities: { title: string; description: string }[];
  useCases: { title: string; description: string }[];
  integrations: string[];
  scope: string;
}

export const services: Service[] = [
  {
    slug: 'web-development',
    title: 'Business Websites',
    summary:
      'Fast websites, SaaS platforms and web apps that turn a first impression into a useful experience.',
    introduction:
      'Give customers a clear path from discovering your business to taking action. We design and engineer websites and web apps around the journeys that matter, from the first page view to the daily work inside a portal.',
    icon: 'globe',
    demo: 'web',
    capabilities: [
      {
        title: 'Marketing websites',
        description:
          'Business websites, corporate sites and campaign pages with clear messaging and fast page loads.',
      },
      {
        title: 'Web apps and SaaS',
        description:
          'Account-based products, customer portals and dashboards with interfaces that hold up to daily use.',
      },
      {
        title: 'E-commerce',
        description:
          'Product discovery, payment and order flows with a storefront designed around how your customers buy.',
      },
      {
        title: 'Content and analytics',
        description:
          'Give your team control of routine updates and measure the actions that matter to your business.',
      },
    ],
    useCases: [
      {
        title: 'Launch a new offer',
        description:
          'Create a campaign page with a clear call to action and route every enquiry to your sales team.',
      },
      {
        title: 'Move a service online',
        description:
          'Give customers a place to book, submit information or track a request on their own.',
      },
    ],
    integrations: ['Headless CMS', 'Stripe', 'Razorpay', 'Search and analytics', 'CRM'],
    scope: 'We agree on the page count, who supplies the copy and imagery, and whether you need enquiries, booking or checkout. Website packages cover different levels of SEO, analytics and content editing.',
    related: { href: '/#pricing', label: 'Compare website packages' },
  },
  {
    slug: 'admin-portals',
    title: 'CMS & Admin Portals',
    summary: 'Update your website and manage incoming enquiries from a private admin portal.',
    introduction: 'Give your team a place to publish routine updates and follow up on leads without searching through shared inboxes.',
    icon: 'layers',
    artwork: 'admin',
    contactService: 'web-development',
    capabilities: [
      { title: 'Content editing', description: 'Set up structured fields for services, products or case studies so editors can publish updates without rebuilding pages.' },
      { title: 'Enquiry inbox', description: 'Collect website form submissions in one place, see contact details and update the status as each enquiry progresses.' },
      { title: 'Admin access and exports', description: 'Restrict the portal to approved staff and export enquiries to CSV for reporting or follow-up in another tool.' },
      { title: 'Setup and handover', description: 'Configure the agreed content types and walk your team through editing, reviewing enquiries and exporting records.' },
    ],
    useCases: [
      { title: 'Keep your catalogue current', description: 'Update products, images or service descriptions when the business changes.' },
      { title: 'Follow up on website leads', description: 'See which enquiries are new, which have been contacted and which are closed.' },
    ],
    integrations: ['Website forms', 'Email notifications', 'CSV export'],
    scope: 'The Website + Admin Portal package covers up to two CMS content types and one admin role. We scope additional roles, CRM sync and content migration separately.',
    related: { href: '/#pricing', label: 'See the Website + Admin Portal package' },
  },
  {
    slug: 'business-systems',
    title: 'CRM, ERP & Billing',
    summary:
      'CRM, ERP and operations tools that give your team a shared view of customers, orders and inventory.',
    introduction:
      'Connect the information your team uses every day. We build CRM and operations systems that fit your sales, inventory and fulfilment processes, with clear ownership and permissions at each step.',
    icon: 'layers',
    demo: 'pipeline',
    capabilities: [
      {
        title: 'Custom CRM',
        description:
          'Track customer records, pipeline stages, follow-ups and account history in one workspace.',
      },
      {
        title: 'ERP and operations',
        description:
          'Connect sales, purchasing, fulfilment and operational reporting around shared records.',
      },
      {
        title: 'Inventory and orders',
        description:
          'Track availability, stock movements, exceptions and order status as work moves between teams.',
      },
      {
        title: 'Billing and payments',
        description: 'Create invoices from accepted orders, track due dates and payment status, and connect to your existing accounting or payment tools where needed.',
      },
      {
        title: 'Management dashboards',
        description:
          'Surface the figures and next actions each role needs, with access controls for sensitive data.',
      },
    ],
    useCases: [
      {
        title: 'Get a reliable pipeline',
        description:
          'Assign an owner to every enquiry and make upcoming follow-ups visible to the entire sales team.',
      },
      {
        title: 'Coordinate fulfilment',
        description:
          'Connect order acceptance, stock availability and dispatch in a single operational view.',
      },
    ],
    integrations: [
      'Accounting systems',
      'Storefronts',
      'Payment gateways',
      'Existing CRM',
      'Reporting tools',
    ],
    scope: 'We map your sales, order and billing processes first. The proposal specifies roles, reporting, data migration and the accounting or payment tools the system needs to connect to.',
  },
  {
    slug: 'automation',
    title: 'Workflow Automation & Integrations',
    summary:
      'Connect your tools and automate the handoffs that slow down sales, support and operations.',
    introduction:
      'Build repeatable workflows around the way work already moves through your team. We connect the tools you use, define when a person needs to step in, and make failures visible so they can be corrected.',
    icon: 'workflow',
    demo: 'workflow',
    capabilities: [
      {
        title: 'n8n workflow automation',
        description:
          'Orchestrate events, approvals, retries and scheduled reporting across your existing tools.',
      },
      {
        title: 'WhatsApp Business',
        description:
          'Connect consent-aware notifications, enquiries and customer support to shared records.',
      },
      {
        title: 'AI-assisted support',
        description:
          'Use approved knowledge for draft replies or triage, with clear escalation paths and human review.',
      },
      {
        title: 'API and event integrations',
        description:
          'Sync records, trigger follow-ups and send the right information to the right system.',
      },
    ],
    useCases: [
      {
        title: 'Respond to leads sooner',
        description:
          'Capture enquiries, check for duplicates, assign an owner and send an acknowledgement.',
      },
      {
        title: 'Make exceptions visible',
        description:
          'Flag failed payments, stalled orders or sync errors and alert the person who can resolve them.',
      },
    ],
    integrations: ['n8n', 'WhatsApp Business API', 'Webhooks', 'Email providers', 'AI model APIs'],
    scope: 'We agree on triggers, data access, approval steps and what happens when a tool fails. Third-party usage costs and any ongoing monitoring are scoped separately.',
  },
  {
    slug: 'custom-software',
    title: 'Custom Web & Mobile Apps',
    summary:
      'Customer portals, internal tools and mobile apps built around your workflows.',
    introduction:
      'We build web and mobile apps around a specific job, from letting customers manage bookings to giving field teams a way to update work on site.',
    icon: 'code',
    demo: 'api',
    capabilities: [
      {
        title: 'Customer and partner portals',
        description: 'Give users a private account to submit requests, access documents or check the status of their work.',
      },
      {
        title: 'Mobile apps and field tools',
        description: 'Build iOS and Android workflows for appointments, job updates, photo capture and notifications. We plan for interrupted connectivity where the job requires it.',
      },
      {
        title: 'Internal applications',
        description:
          'Build tools for approvals, scheduling, service delivery and other workflows specific to your team.',
      },
      {
        title: 'Backend systems',
        description:
          'Define data models and business rules that support reliable access, updates and reporting.',
      },
      {
        title: 'APIs and integrations',
        description:
          'Build documented interfaces for external systems and use clear authentication boundaries.',
      },
      {
        title: 'Deployment and support',
        description:
          'Ship with an agreed hosting plan, release process and documentation for ongoing maintenance.',
      },
    ],
    useCases: [
      {
        title: 'Replace a critical spreadsheet',
        description:
          'Move business rules into a shared tool with approvals, permissions and an audit history.',
      },
      {
        title: 'Connect a legacy system',
        description: 'Build a stable API around existing records so a new portal can use them reliably.',
      },
    ],
    integrations: [
      'Relational databases',
      'Identity providers',
      'REST APIs',
      'Cloud infrastructure',
      'ERP platforms',
    ],
    scope: 'We agree on the platforms, user roles, core screens and integrations before development. For mobile apps, we also define who owns the store accounts and what release support is included.',
    related: { href: '/services/mobile-development/', label: 'Explore mobile development' },
  },
  {
    slug: 'mobile-development',
    title: 'Mobile Development',
    summary:
      'iOS and Android apps that connect customers and field teams to the systems behind your business.',
    introduction:
      'Give people a reliable way to get things done on the move. We design mobile experiences around context, touch and connectivity, and connect them to the same data your business already uses.',
    icon: 'phone',
    demo: 'mobile',
    capabilities: [
      {
        title: 'Cross-platform apps',
        description:
          'Design shared product experiences for iOS and Android with platform-specific details where needed.',
      },
      {
        title: 'Field and customer tools',
        description:
          'Build task lists, booking, status updates and photo capture around the way people use their phones.',
      },
      {
        title: 'Backend integration',
        description:
          'Connect apps to account data, payments and notifications through well-defined APIs.',
      },
      {
        title: 'Release planning',
        description: 'Plan device testing, store submission and ongoing releases with your team.',
      },
    ],
    useCases: [
      {
        title: 'Equip teams in the field',
        description:
          'Let staff check assignments, add proof of completion and sync updates back to operations.',
      },
      {
        title: 'Offer customer self-service',
        description: 'Make bookings, order status and account information easy to reach from a phone.',
      },
    ],
    integrations: ['Push notifications', 'Maps', 'Camera and file upload', 'Payments', 'Backend APIs'],
    scope: 'We confirm target devices, required permissions, app store submission responsibilities and which features must work without a connection.',
  },
  {
    slug: 'ui-ux-design',
    title: 'UI/UX Design & Prototyping',
    summary: 'Plan user journeys, design screens and try a clickable prototype before development.',
    introduction: 'See how your site or app will work before committing to a build. We map the main tasks, design the screens and connect them in a prototype your team can review.',
    icon: 'layers',
    artwork: 'design',
    contactService: 'not-sure',
    capabilities: [
      { title: 'User journeys and information architecture', description: 'Map the key tasks and decide how pages, screens and navigation should fit together.' },
      { title: 'Wireframes and interface design', description: 'Review the page structure early, then refine typography, spacing, colour and responsive layouts.' },
      { title: 'Clickable prototypes', description: 'Connect the main screens so you can walk through a booking, onboarding flow or dashboard task and gather feedback.' },
      { title: 'Components and developer handover', description: 'Document reusable components and states such as loading, empty results, errors and success. Share the design files for implementation.' },
    ],
    useCases: [
      { title: 'Plan a new product', description: 'Review one core journey with your team or early users before committing to development.' },
      { title: 'Improve an existing interface', description: 'Simplify a task that causes confusion, such as finding a service, completing a form or navigating a portal.' },
    ],
    integrations: [],
    scope: 'We agree on the number of screens, device sizes, prototype flows and revision rounds. User research, formal usability testing and development can be scoped as part of the project.',
    related: { href: '/designs/', label: 'Browse the design catalogue' },
  },
];

export const process = [
  {
    title: 'Discover',
    icon: 'search',
    description:
      'Map how the work happens today, what gets in the way and what a better outcome looks like.',
  },
  {
    title: 'Plan',
    icon: 'target',
    description:
      'Agree on scope, priorities and an architecture that can support the next stage of your business.',
  },
  {
    title: 'Design & build',
    icon: 'code',
    description:
      'Make the experience tangible early, then build and integrate the pieces in reviewable increments.',
  },
  {
    title: 'Test & refine',
    icon: 'shield',
    description:
      'Test complete workflows, edge cases and usability with the people who will use the system.',
  },
  {
    title: 'Launch & support',
    icon: 'rocket',
    description:
      'Deploy, hand over documentation and agree how to monitor, support and improve the system.',
  },
];
