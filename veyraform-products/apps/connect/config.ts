import type { ProductDefinition } from '../../packages/shared/types.js';

export const definition: ProductDefinition = {
  id: 'connect', name: 'Veyraform Connect', tagline: 'Every conversation, owned and answered.',
  description: 'A shared WhatsApp inbox with durable conversation history, clear ownership and practical follow-through.', icon: 'MessageCircle',
  highlights: ['Shared conversation inbox', 'Message status tracking', 'Templates and keyword rules'],
  resources: [
    { key: 'conversations', label: 'Conversations', singular: 'conversation', description: 'WhatsApp customer conversations and their current owner.', titleField: 'customerName', statusField: 'status', stages: ['open', 'pending', 'resolved'], columns: ['customerName', 'phone', 'status', 'assignedTo', 'lastMessageAt'], fields: [
      { key: 'customerName', label: 'Customer name', required: true }, { key: 'phone', label: 'WhatsApp number', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['open', 'pending', 'resolved'], required: true },
      { key: 'assignedTo', label: 'Assigned to', help: 'Team member name or user ID.' }, { key: 'labels', label: 'Labels', type: 'json', help: 'JSON array of labels.' },
      { key: 'notes', label: 'Internal notes', type: 'textarea' }, { key: 'lastMessageAt', label: 'Last message', type: 'datetime', readOnly: true },
      { key: 'lastMessage', label: 'Latest message', type: 'textarea', readOnly: true }, { key: 'unread', label: 'Unread messages', type: 'number', readOnly: true },
    ] },
    { key: 'messages', label: 'Messages', singular: 'message', description: 'Inbound and outbound WhatsApp messages with provider delivery status.', titleField: 'text', statusField: 'status', columns: ['direction', 'phone', 'text', 'status', 'createdAt'], readOnly: true, fields: [
      { key: 'conversationId', label: 'Conversation ID', readOnly: true }, { key: 'phone', label: 'WhatsApp number', readOnly: true }, { key: 'direction', label: 'Direction', readOnly: true },
      { key: 'text', label: 'Message', type: 'textarea', readOnly: true }, { key: 'status', label: 'Delivery status', readOnly: true }, { key: 'createdAt', label: 'Received at', type: 'datetime', readOnly: true }, { key: 'providerId', label: 'Provider ID', readOnly: true },
    ] },
    { key: 'templates', label: 'Message templates', singular: 'template', description: 'Approved WhatsApp templates available to agents.', titleField: 'name', columns: ['name', 'templateName', 'language', 'body', 'active'], fields: [
      { key: 'name', label: 'Display name', required: true }, { key: 'templateName', label: 'WhatsApp template name', required: true }, { key: 'language', label: 'Language code', required: true },
      { key: 'body', label: 'Template preview', type: 'textarea' }, { key: 'active', label: 'Available', type: 'select', options: ['true', 'false'], required: true },
    ] },
    { key: 'keyword-rules', label: 'Keyword rules', singular: 'keyword rule', description: 'Automatically label or route conversations when an inbound message contains a keyword.', titleField: 'keyword', columns: ['keyword', 'label', 'assignTo', 'active'], fields: [
      { key: 'keyword', label: 'Keyword', required: true }, { key: 'label', label: 'Apply label' }, { key: 'assignTo', label: 'Assign to' }, { key: 'active', label: 'Available', type: 'select', options: ['true', 'false'], required: true },
    ] },
    { key: 'automation-runs', label: 'Automation runs', singular: 'automation run', description: 'n8n workflow attempts with bounded retry history.', titleField: 'event', statusField: 'status', readOnly: true, columns: ['event', 'status', 'attempts', 'createdAt'], fields: [
      { key: 'event', label: 'Event', readOnly: true }, { key: 'status', label: 'Status', readOnly: true }, { key: 'attempts', label: 'Attempts', type: 'number', readOnly: true }, { key: 'lastError', label: 'Last error', type: 'textarea', readOnly: true }, { key: 'conversationId', label: 'Conversation ID', readOnly: true }, { key: 'createdAt', label: 'Created at', type: 'datetime', readOnly: true },
    ] },
  ],
};



