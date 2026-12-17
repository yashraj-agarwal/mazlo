import type { ProductDefinition } from '../../packages/shared/types.js';
export const definition: ProductDefinition = {
  id: 'projects', name: 'Veyraform Projects', tagline: 'Good work, clearly organised.', icon: 'Layers',
  description: 'A delivery workspace connecting projects, tasks, time and client progress.',
  highlights: ['Project delivery & task boards', 'Billable time and budgets', 'Isolated client portal'],
  resources: [
    { key: 'projects', label: 'Projects', singular: 'project', description: 'Organise delivery, ownership, budgets and client expectations.', titleField: 'name', statusField: 'status', stages: ['planned', 'active', 'on-hold', 'completed', 'cancelled'], columns: ['name', 'clientId', 'status', 'endDate', 'progress', 'budget'], fields: [
      { key: 'name', label: 'Project name', required: true }, { key: 'clientId', label: 'Client', reference: 'clients', required: true }, { key: 'description', label: 'Project brief', type: 'textarea' },
      { key: 'status', label: 'Status', type: 'select', options: ['planned', 'active', 'on-hold', 'completed', 'cancelled'], required: true }, { key: 'startDate', label: 'Start date', type: 'date', required: true }, { key: 'endDate', label: 'Target date', type: 'date', required: true },
      { key: 'budget', label: 'Client budget', type: 'money', min: 0 }, { key: 'hourlyRate', label: 'Default billing rate / hour', type: 'money', min: 0 }, { key: 'costRate', label: 'Internal cost / hour', type: 'money', min: 0 },
      { key: 'memberUserIds', label: 'Assigned account IDs', type: 'json', help: 'JSON array of organisation user UUIDs. Managers can assign team members from Settings.' },
      { key: 'progress', label: 'Task completion (%)', type: 'number', readOnly: true }, { key: 'portalEnabled', label: 'Share progress in client portal', type: 'checkbox' }, { key: 'notes', label: 'Internal notes', type: 'textarea' },
    ] },
    { key: 'tasks', label: 'Tasks', singular: 'task', description: 'Plan the next deliverable, make dependencies explicit and keep work moving.', titleField: 'name', statusField: 'status', stages: ['backlog', 'in-progress', 'review', 'done', 'blocked'], columns: ['name', 'projectId', 'status', 'priority', 'dueDate', 'assigneeUserId'], fields: [
      { key: 'name', label: 'Task name', required: true }, { key: 'projectId', label: 'Project', reference: 'projects', required: true }, { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'status', label: 'Status', type: 'select', options: ['backlog', 'in-progress', 'review', 'done', 'blocked'], required: true }, { key: 'priority', label: 'Priority', type: 'select', options: ['low', 'normal', 'high', 'urgent'], required: true },
      { key: 'assigneeUserId', label: 'Assignee account ID', help: 'Must be assigned to the project. Leave blank for unassigned.' }, { key: 'dueDate', label: 'Due date', type: 'date', required: true },
      { key: 'estimatedMinutes', label: 'Estimate (minutes)', type: 'number', min: 0 }, { key: 'dependencies', label: 'Dependency task IDs', type: 'json', help: 'Array of task UUIDs from this project. Dependencies must be complete before this task can finish.' },
      { key: 'recurrence', label: 'Repeat after completion', type: 'select', options: ['none', 'weekly', 'monthly'] }, { key: 'completedAt', label: 'Completed at', type: 'datetime', readOnly: true }, { key: 'clientId', label: 'Client', reference: 'clients', readOnly: true },
    ] },
    { key: 'milestones', label: 'Milestones', singular: 'milestone', description: 'Make delivery checkpoints visible to the team and, when approved, the client.', titleField: 'name', statusField: 'status', columns: ['name', 'projectId', 'dueDate', 'status', 'clientVisible'], fields: [
      { key: 'name', label: 'Milestone', required: true }, { key: 'projectId', label: 'Project', reference: 'projects', required: true }, { key: 'dueDate', label: 'Due date', type: 'date', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['planned', 'in-progress', 'completed'], required: true }, { key: 'description', label: 'Description', type: 'textarea' }, { key: 'clientVisible', label: 'Include in client progress', type: 'checkbox' }, { key: 'clientId', label: 'Client', reference: 'clients', readOnly: true },
    ] },
    { key: 'clients', label: 'Clients', singular: 'client', description: 'Client relationships, account contacts and communication context.', titleField: 'name', columns: ['name', 'contactName', 'email', 'phone'], fields: [
      { key: 'name', label: 'Company / client name', required: true }, { key: 'contactName', label: 'Primary contact', required: true }, { key: 'email', label: 'Email', type: 'email', required: true }, { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'address', label: 'Address', type: 'textarea' }, { key: 'notes', label: 'Internal account notes', type: 'textarea' },
    ] },
    { key: 'time-entries', label: 'Timesheets', singular: 'time entry', description: 'Manual and timer-based work logs with billable value and internal cost.', titleField: 'name', columns: ['name', 'projectId', 'date', 'minutes', 'billable', 'billableAmount'], fields: [
      { key: 'name', label: 'Work summary', required: true }, { key: 'projectId', label: 'Project', reference: 'projects', required: true }, { key: 'taskId', label: 'Task', reference: 'tasks' }, { key: 'date', label: 'Work date', type: 'date', required: true },
      { key: 'minutes', label: 'Duration (minutes)', type: 'number', min: 1, required: true }, { key: 'billable', label: 'Billable work', type: 'checkbox' },
      { key: 'hourlyRate', label: 'Billing rate / hour', type: 'money', min: 0 }, { key: 'costRate', label: 'Internal cost / hour', type: 'money', min: 0 },
      { key: 'userId', label: 'Account ID', readOnly: true }, { key: 'billableAmount', label: 'Billable value', type: 'money', readOnly: true }, { key: 'costAmount', label: 'Internal cost', type: 'money', readOnly: true }, { key: 'clientId', label: 'Client', reference: 'clients', readOnly: true }, { key: 'invoiceId', label: 'Invoice', reference: 'invoices', readOnly: true },
    ] },
    { key: 'documents', label: 'Documents', singular: 'document', description: 'Register project deliverables and attach files. Approved summaries can be shared with the client.', titleField: 'name', statusField: 'status', columns: ['name', 'projectId', 'kind', 'status', 'clientVisible'], fields: [
      { key: 'name', label: 'Document name', required: true }, { key: 'projectId', label: 'Project', reference: 'projects', required: true }, { key: 'kind', label: 'Type', type: 'select', options: ['proposal', 'quotation', 'deliverable', 'brief', 'other'], required: true },
      { key: 'status', label: 'Review status', type: 'select', options: ['draft', 'review', 'approved', 'changes-requested'], required: true }, { key: 'content', label: 'Document content / summary', type: 'textarea' }, { key: 'clientVisible', label: 'Publish approved summary to client portal', type: 'checkbox' }, { key: 'clientId', label: 'Client', reference: 'clients', readOnly: true },
    ] },
    { key: 'invoices', label: 'Billing', singular: 'invoice', description: 'Track project invoices and payments. This is operational billing, not a statutory accounting system.', titleField: 'name', statusField: 'status', columns: ['name', 'projectId', 'status', 'total', 'paid', 'dueDate'], fields: [
      { key: 'name', label: 'Invoice reference', required: true }, { key: 'projectId', label: 'Project', reference: 'projects', required: true }, { key: 'status', label: 'Status', type: 'select', options: ['draft', 'issued', 'void'], required: true }, { key: 'dueDate', label: 'Payment due', type: 'date', required: true },
      { key: 'items', label: 'Line items', type: 'json', required: true, help: 'Array of {description, quantity, unitPrice, taxBps}. Unit prices in minor units.' }, { key: 'discount', label: 'Discount before tax', type: 'money', min: 0 },
      { key: 'total', label: 'Total', type: 'money', readOnly: true }, { key: 'paid', label: 'Paid', type: 'money', readOnly: true }, { key: 'outstanding', label: 'Outstanding', type: 'money', readOnly: true }, { key: 'clientId', label: 'Client', reference: 'clients', readOnly: true },
    ] },
    { key: 'payments', label: 'Payments', singular: 'payment', description: 'Record actual received payments against issued project invoices.', titleField: 'name', columns: ['name', 'invoiceId', 'amount', 'date', 'method'], fields: [
      { key: 'name', label: 'Receipt reference', required: true }, { key: 'invoiceId', label: 'Invoice', reference: 'invoices', required: true }, { key: 'amount', label: 'Amount received', type: 'money', min: 1, required: true }, { key: 'date', label: 'Payment date', type: 'date', required: true }, { key: 'method', label: 'Method', type: 'select', options: ['bank-transfer', 'card', 'cash', 'other'], required: true }, { key: 'notes', label: 'Notes', type: 'textarea' },
    ] },
    { key: 'requests', label: 'Client requests', singular: 'client request', description: 'A shared queue of client feedback and delivery requests.', titleField: 'name', clientVisible: true, clientActionOnly: true, statusField: 'status', columns: ['name', 'projectId', 'status', 'priority'], fields: [
      { key: 'name', label: 'Request subject', required: true }, { key: 'projectId', label: 'Project', required: true }, { key: 'description', label: 'Request details', type: 'textarea', required: true }, { key: 'status', label: 'Status', type: 'select', options: ['new', 'acknowledged', 'in-progress', 'resolved'], required: true }, { key: 'priority', label: 'Priority', type: 'select', options: ['low', 'normal', 'high'] }, { key: 'response', label: 'Team response', type: 'textarea' }, { key: 'clientId', label: 'Client', readOnly: true },
    ] },
    { key: 'comments', label: 'Discussion', singular: 'comment', description: 'Project and task discussion. Client messages use the shared project channel.', titleField: 'name', clientVisible: true, clientActionOnly: true, columns: ['name', 'projectId', 'taskId', 'authorName'], fields: [
      { key: 'name', label: 'Comment', type: 'textarea', required: true }, { key: 'projectId', label: 'Project', required: true }, { key: 'taskId', label: 'Task' }, { key: 'authorName', label: 'Author', readOnly: true }, { key: 'authorId', label: 'Account ID', readOnly: true }, { key: 'clientId', label: 'Client', readOnly: true },
    ] },
    { key: 'templates', label: 'Project templates', singular: 'template', description: 'Save reusable task blueprints. Applying them to a project is unavailable.', titleField: 'name', columns: ['name', 'description'], fields: [
      { key: 'name', label: 'Template name', required: true }, { key: 'description', label: 'Description', type: 'textarea' }, { key: 'tasks', label: 'Task blueprint', type: 'json', required: true, help: 'Array of {name, offsetDays, estimatedMinutes, priority}. Dates are relative to the project start.' },
    ] },
    { key: 'portal', label: 'Client progress', singular: 'client progress', description: 'Published project progress. Internal notes, budgets, time costs and unapproved documents are excluded.', titleField: 'name', readOnly: true, clientVisible: true, columns: ['name', 'status', 'progress', 'endDate'], fields: [
      { key: 'name', label: 'Project', readOnly: true }, { key: 'status', label: 'Status', readOnly: true }, { key: 'progress', label: 'Progress (%)', type: 'number', readOnly: true }, { key: 'endDate', label: 'Target date', type: 'date', readOnly: true }, { key: 'description', label: 'Brief', type: 'textarea', readOnly: true }, { key: 'milestones', label: 'Published milestones', type: 'json', readOnly: true }, { key: 'deliverables', label: 'Approved deliverables', type: 'json', readOnly: true }, { key: 'clientId', label: 'Client ID', readOnly: true },
    ] },
    { key: 'timers', label: 'Timer history', singular: 'timer', description: 'Time tracking sessions. Start and stop timers from the delivery workspace.', titleField: 'name', readOnly: true, columns: ['name', 'projectId', 'startedAt', 'stoppedAt', 'userId'], fields: [
      { key: 'name', label: 'Work summary', readOnly: true }, { key: 'projectId', label: 'Project', reference: 'projects', readOnly: true }, { key: 'startedAt', label: 'Started', type: 'datetime', readOnly: true }, { key: 'stoppedAt', label: 'Stopped', type: 'datetime', readOnly: true }, { key: 'userId', label: 'Account ID', readOnly: true },
    ] },
  ],
};
