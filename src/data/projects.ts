import type { DemoKind } from './services';
import { clientProjects } from './client-projects';

interface ProjectBase {
  slug: string;
  title: string;
  category: string;
  industry: string;
  summary: string;
  features: { title: string; detail: string }[];
}

interface ConceptProject extends ProjectBase {
  demo: DemoKind;
  problem: string;
  solution: string;
  stack: string[];
}

export interface ClientProject extends ProjectBase {
  solutionTitle: string;
  url: string;
  overview: string;
  accent: string;
  capture: string;
}

export type Project = ConceptProject | ClientProject;
export { clientProjects };

export const conceptProjects: ConceptProject[] = [
  {
    slug: 'relay-crm',
    title: 'Relay CRM',
    category: 'Business systems',
    industry: 'B2B services',
    demo: 'pipeline',
    summary: 'A shared workspace for leads, ownership and the next action.',
    problem:
      'Enquiries arrive across several channels, and handoffs happen in chat. It becomes difficult to know who is following up and which deals need attention.',
    solution:
      'Relay explores a unified lead inbox, a visual pipeline and a record of every interaction. A handoff includes ownership, context and an explicit next step.',
    stack: ['TypeScript', 'PostgreSQL', 'REST API'],
    features: [
      {
        title: 'Pipeline visibility',
        detail: 'See the current stage and next action for each opportunity from one shared view.',
      },
      {
        title: 'Lead ownership',
        detail: 'Give every lead a named owner and make reassignment visible in its activity history.',
      },
      {
        title: 'Customer timeline',
        detail:
          'Keep notes, follow-ups and status changes together for the next person who opens a record.',
      },
    ],
  },
  {
    slug: 'signal-flow',
    title: 'Signal Flow',
    category: 'Automation',
    industry: 'Sales operations',
    demo: 'workflow',
    summary: 'A lead intake workflow from first enquiry to a tracked follow-up.',
    problem:
      'When leads arrive through forms and messages, copying data into a CRM creates delays and duplicate records.',
    solution:
      'Signal Flow demonstrates how to normalise an enquiry, check for a matching record, assign an owner and send a confirmation. A visible exception path supports manual review.',
    stack: ['n8n', 'Webhooks', 'WhatsApp Business API'],
    features: [
      {
        title: 'One intake path',
        detail: 'Accept enquiries from multiple channels with a shared set of required fields.',
      },
      {
        title: 'Duplicate handling',
        detail: 'Check existing records before creating a new opportunity.',
      },
      {
        title: 'Exception review',
        detail:
          'Put failed or ambiguous steps in a review queue with the context needed to resolve them.',
      },
    ],
  },
  {
    slug: 'stockroom',
    title: 'Stockroom',
    category: 'Business systems',
    industry: 'Retail and fulfilment',
    demo: 'store',
    summary: 'An operations console for stock, orders and dispatch.',
    problem:
      'A growing store needs to keep the online catalogue in sync with stock on hand while several people work on the same order queue.',
    solution:
      'Stockroom illustrates a shared inventory and dispatch view with reserved quantities, low-stock signals and an explicit handoff from picking to dispatch.',
    stack: ['TypeScript', 'PostgreSQL', 'Commerce APIs'],
    features: [
      {
        title: 'Available stock',
        detail: 'Separate available units from units already reserved for an order.',
      },
      {
        title: 'Order queue',
        detail: 'Surface the current fulfilment stage and the actions still outstanding.',
      },
      {
        title: 'Stock exceptions',
        detail: 'Help staff identify inventory discrepancies and items that need reordering.',
      },
    ],
  },
  {
    slug: 'forma-portal',
    title: 'Forma Portal',
    category: 'Web applications',
    industry: 'Professional services',
    demo: 'web',
    summary: 'A self-service portal for client requests and updates.',
    problem:
      'Clients have to ask for status updates, and new requests often arrive without enough information for the team to start.',
    solution:
      'Forma explores a client-facing portal with guided intake, shared documents and visible milestones. The internal team retains control of what each client can see.',
    stack: ['Astro', 'TypeScript', 'Identity API'],
    features: [
      {
        title: 'Guided intake',
        detail: 'Collect the information needed to review a request in one place.',
      },
      {
        title: 'Project visibility',
        detail: 'Give clients access to status, milestones and open requests.',
      },
      {
        title: 'Account permissions',
        detail: 'Scope documents and activity to the right organisation and user.',
      },
    ],
  },
];

export const projects: Project[] = [...clientProjects, ...conceptProjects];
