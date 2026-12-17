import type { ProductDefinition } from '../../packages/shared/types.js';

export const definition: ProductDefinition = {
  id: 'crm', name: 'Veyraform CRM', tagline: 'Every relationship. A clear next step.',
  description: 'A focused sales workspace for relationships, opportunities and follow-through.', icon: 'Users',
  highlights: ['Configurable sales pipeline', 'Connected customer records', 'Calculated quotations'],
  resources: [
    { key: 'leads', label: 'Leads', singular: 'lead', description: 'Capture interest, qualify the fit, and turn conversations into opportunities.', titleField: 'name', statusField: 'status', stages: ['new', 'contacted', 'qualified', 'unqualified', 'converted'], columns: ['name', 'company', 'status', 'source', 'score', 'ownerId'], fields: [
      { key: 'name', label: 'Full name', required: true }, { key: 'email', label: 'Email', type: 'email' }, { key: 'phone', label: 'Phone', type: 'tel' }, { key: 'company', label: 'Company' },
      { key: 'source', label: 'Lead source', type: 'select', options: ['website', 'referral', 'outbound', 'event', 'partner', 'other'], required: true },
      { key: 'status', label: 'Qualification', type: 'select', options: ['new', 'contacted', 'qualified', 'unqualified', 'converted'], required: true },
      { key: 'priority', label: 'Priority', type: 'select', options: ['low', 'normal', 'high'], required: true }, { key: 'ownerId', label: 'Salesperson', reference: 'team' },
      { key: 'followUpAt', label: 'Next follow-up', type: 'datetime' }, { key: 'estimatedValue', label: 'Potential value', type: 'money', min: 0 },
      { key: 'tags', label: 'Tags', type: 'json', help: 'JSON array, for example ["enterprise", "warm"].' }, { key: 'customFields', label: 'Custom fields', type: 'json', help: 'JSON object for your business-specific information.' },
      { key: 'notes', label: 'Notes', type: 'textarea' }, { key: 'score', label: 'Lead score', type: 'number', readOnly: true }, { key: 'contactId', label: 'Converted contact', reference: 'contacts', readOnly: true },
    ] },
    { key: 'deals', label: 'Opportunities', singular: 'opportunity', description: 'Track commercial value and move each opportunity through your sales process.', titleField: 'name', statusField: 'status', columns: ['name', 'contactId', 'stageId', 'value', 'closeDate', 'ownerId'], fields: [
      { key: 'name', label: 'Opportunity name', required: true }, { key: 'contactId', label: 'Contact', reference: 'contacts', required: true }, { key: 'companyId', label: 'Company', reference: 'companies' },
      { key: 'stageId', label: 'Pipeline stage', reference: 'stages', required: true }, { key: 'value', label: 'Deal value', type: 'money', required: true, min: 0 },
      { key: 'closeDate', label: 'Expected close', type: 'date', required: true }, { key: 'ownerId', label: 'Salesperson', reference: 'team' }, { key: 'lostReason', label: 'Lost reason', type: 'textarea', help: 'Required when moving to a lost stage.' },
      { key: 'notes', label: 'Notes', type: 'textarea' }, { key: 'status', label: 'Outcome', readOnly: true }, { key: 'probability', label: 'Probability (%)', type: 'number', readOnly: true },
      { key: 'leadId', label: 'Original lead', reference: 'leads' }, { key: 'closedAt', label: 'Closed at', type: 'datetime', readOnly: true },
    ] },
    { key: 'contacts', label: 'Contacts', singular: 'contact', description: 'One customer record, connected to the people and opportunities around it.', titleField: 'name', columns: ['name', 'email', 'phone', 'companyId', 'ownerId'], fields: [
      { key: 'name', label: 'Full name', required: true }, { key: 'email', label: 'Email', type: 'email' }, { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'companyId', label: 'Company', reference: 'companies' }, { key: 'jobTitle', label: 'Job title' }, { key: 'ownerId', label: 'Account owner', reference: 'team' },
      { key: 'tags', label: 'Tags', type: 'json' }, { key: 'notes', label: 'Customer notes', type: 'textarea' },
    ] },
    { key: 'companies', label: 'Companies', singular: 'company', description: 'Keep account details, contact information and commercial context together.', titleField: 'name', columns: ['name', 'industry', 'email', 'phone'], fields: [
      { key: 'name', label: 'Company name', required: true }, { key: 'industry', label: 'Industry' }, { key: 'email', label: 'Business email', type: 'email' }, { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'website', label: 'Website', help: 'Full https:// URL.' }, { key: 'address', label: 'Address', type: 'textarea' }, { key: 'notes', label: 'Account notes', type: 'textarea' },
    ] },
    { key: 'activities', label: 'Activities', singular: 'activity', description: 'Calls, meetings and follow-ups with a clear owner and deadline.', titleField: 'name', statusField: 'status', stages: ['scheduled', 'completed', 'cancelled'], columns: ['name', 'type', 'dueAt', 'status', 'ownerId', 'dealId'], fields: [
      { key: 'name', label: 'Activity', required: true }, { key: 'type', label: 'Type', type: 'select', options: ['call', 'meeting', 'email', 'task', 'follow-up'], required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['scheduled', 'completed', 'cancelled'], required: true }, { key: 'priority', label: 'Priority', type: 'select', options: ['low', 'normal', 'high'] },
      { key: 'dueAt', label: 'Due at', type: 'datetime', required: true }, { key: 'ownerId', label: 'Assigned to', reference: 'team' },
      { key: 'leadId', label: 'Lead', reference: 'leads' }, { key: 'contactId', label: 'Contact', reference: 'contacts' }, { key: 'dealId', label: 'Opportunity', reference: 'deals' },
      { key: 'notes', label: 'Notes / outcome', type: 'textarea' }, { key: 'completedAt', label: 'Completed at', type: 'datetime', readOnly: true },
    ] },
    { key: 'quotations', label: 'Quotations', singular: 'quotation', description: 'Prepare itemised offers with server-calculated discounts, taxes and totals.', titleField: 'name', statusField: 'status', stages: ['draft', 'sent', 'approved', 'rejected', 'expired'], columns: ['name', 'contactId', 'status', 'total', 'validUntil'], fields: [
      { key: 'name', label: 'Quotation reference', required: true }, { key: 'contactId', label: 'Customer', reference: 'contacts', required: true }, { key: 'dealId', label: 'Opportunity', reference: 'deals' },
      { key: 'status', label: 'Status', type: 'select', options: ['draft', 'sent', 'approved', 'rejected', 'expired'], required: true }, { key: 'validUntil', label: 'Valid until', type: 'date', required: true },
      { key: 'items', label: 'Line items', type: 'json', required: true, help: 'Array of {description, quantity, unitPrice, taxBps}. unitPrice is in minor units; taxBps 1800 means 18%.' },
      { key: 'discount', label: 'Discount before tax', type: 'money', min: 0 }, { key: 'notes', label: 'Terms and notes', type: 'textarea' },
      { key: 'subtotal', label: 'Subtotal', type: 'money', readOnly: true }, { key: 'tax', label: 'Tax', type: 'money', readOnly: true }, { key: 'total', label: 'Total', type: 'money', readOnly: true },
      { key: 'approvedBy', label: 'Approval recorded by', readOnly: true }, { key: 'approvedAt', label: 'Approval recorded at', type: 'datetime', readOnly: true },
    ] },
    { key: 'team', label: 'Sales team', singular: 'salesperson', description: 'Sales ownership and performance. Application access is managed separately in Organisation settings.', titleField: 'name', statusField: 'status', columns: ['name', 'email', 'role', 'target', 'status'], fields: [
      { key: 'name', label: 'Name', required: true }, { key: 'email', label: 'Email', type: 'email', required: true }, { key: 'role', label: 'Sales role', type: 'select', options: ['sales-manager', 'sales-representative'], required: true },
      { key: 'target', label: 'Monthly revenue target', type: 'money', min: 0 }, { key: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'], required: true },
    ] },
    { key: 'stages', label: 'Pipeline setup', singular: 'pipeline stage', description: 'Define your sales process. Open stages progress one step at a time; loss can be recorded from any open stage.', titleField: 'name', columns: ['name', 'position', 'probability', 'outcome'], fields: [
      { key: 'name', label: 'Stage name', required: true }, { key: 'position', label: 'Order', type: 'number', required: true, min: 0 }, { key: 'probability', label: 'Probability (%)', type: 'number', required: true, min: 0 },
      { key: 'outcome', label: 'Stage outcome', type: 'select', options: ['open', 'won', 'lost'], required: true },
    ] },
    { key: 'stage-history', label: 'Stage history', singular: 'stage transition', description: 'Immutable history of opportunity transitions and the person who made each change.', titleField: 'name', readOnly: true, columns: ['name', 'dealId', 'fromStage', 'toStage', 'changedBy', 'changedAt'], fields: [
      { key: 'name', label: 'Transition', readOnly: true }, { key: 'dealId', label: 'Opportunity', reference: 'deals', readOnly: true }, { key: 'fromStage', label: 'Previous stage', readOnly: true }, { key: 'toStage', label: 'New stage', readOnly: true }, { key: 'changedBy', label: 'Changed by', readOnly: true }, { key: 'changedAt', label: 'Changed at', type: 'datetime', readOnly: true },
    ] },
  ],
};
