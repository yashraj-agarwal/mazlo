export type DemoKind = 'overview' | 'web' | 'pipeline' | 'workflow' | 'api' | 'mobile' | 'store' | 'whatsapp';

interface Service {
  slug: string;
  title: string;
  headline: string;
  summary: string;
  introduction: string;
  problem: string;
  icon: string;
  demo: DemoKind;
  capabilities: { title: string; description: string }[];
  useCases: { title: string; description: string }[];
  integrations: string[];
}

export const services: Service[] = [
  {
    slug: 'web-development',
    title: 'Web Development',
    headline: 'Web experiences that earn their place.',
    summary:
      'Fast websites, SaaS platforms and web apps that turn a first impression into a useful experience.',
    introduction:
      'Give customers a clear path from discovering your business to taking action. We design and engineer websites and web apps around the journeys that matter, from the first page view to the daily work inside a portal.',
    problem:
      'Slow pages, difficult content updates and confusing enquiry or checkout flows make it harder for customers to act.',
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
  },
  {
    slug: 'business-systems',
    title: 'Business Systems',
    headline: 'Bring the daily work into one place.',
    summary:
      'CRM, ERP and operations tools that give your team a shared view of customers, orders and inventory.',
    introduction:
      'Connect the information your team uses every day. We build CRM and operations systems that fit your sales, inventory and fulfilment processes, with clear ownership and permissions at each step.',
    problem:
      'Separate spreadsheets and inboxes make it easy to miss a follow-up, double-enter an order or promise stock you no longer have.',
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
  },
  {
    slug: 'automation',
    title: 'Automation & AI',
    headline: 'Give repetitive work a reliable workflow.',
    summary:
      'Connect your tools and automate the handoffs that slow down sales, support and operations.',
    introduction:
      'Build repeatable workflows around the way work already moves through your team. We connect the tools you use, define when a person needs to step in, and make failures visible so they can be corrected.',
    problem:
      'Manual data entry and repetitive replies take time from higher-value work. Workflows can capture, route and report routine activity as it happens.',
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
  },
  {
    slug: 'custom-software',
    title: 'Custom Software',
    headline: 'Software shaped around how you work.',
    summary:
      'Purpose-built applications, APIs and internal tools for the parts of your business that need their own rules.',
    introduction:
      'When your work depends on its own rules, those rules belong in the software. We design the data, interfaces and integrations together so the application is easier to operate and evolve.',
    problem:
      'Critical work can get trapped in hand-maintained spreadsheets, email approvals or systems that require the same information to be entered twice.',
    icon: 'code',
    demo: 'api',
    capabilities: [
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
  },
  {
    slug: 'mobile-development',
    title: 'Mobile Development',
    headline: 'Make the work mobile.',
    summary:
      'iOS and Android apps that connect customers and field teams to the systems behind your business.',
    introduction:
      'Give people a reliable way to get things done on the move. We design mobile experiences around context, touch and connectivity, and connect them to the same data your business already uses.',
    problem:
      'Teams in the field need simple access to the next job, the right record and a reliable way to report an update.',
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
