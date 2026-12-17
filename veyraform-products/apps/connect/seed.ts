export const seed: Record<string, Record<string, any>[]> = {
  conversations: [
    { _id: 'c3000000-0000-4000-8000-000000000001', customerName: 'Priya Nair', phone: '+919800002001', status: 'open', assignedTo: 'Maya Kapoor', labels: ['sales'], notes: 'Asked for a short overview before a call.', lastMessage: 'Could you share the warehouse rollout overview?', lastMessageAt: new Date(Date.now() - 18 * 60_000).toISOString(), unread: 1 },
    { _id: 'c3000000-0000-4000-8000-000000000002', customerName: 'Kabir Sethi', phone: '+919800002002', status: 'pending', assignedTo: 'Aarav Mehta', labels: ['support'], notes: '', lastMessage: 'The invite link worked, thank you.', lastMessageAt: new Date(Date.now() - 3 * 3_600_000).toISOString(), unread: 0 },
    { _id: 'c3000000-0000-4000-8000-000000000003', customerName: 'Ananya Rao', phone: '+919800002003', status: 'open', assignedTo: '', labels: ['priority'], notes: 'New inquiry from the website.', lastMessage: 'I need help understanding your rental product.', lastMessageAt: new Date(Date.now() - 26 * 3_600_000).toISOString(), unread: 2 },
  ],
  messages: [
    { _id: 'c3000000-0000-4000-8000-000000000011', conversationId: 'c3000000-0000-4000-8000-000000000001', phone: '+919800002001', direction: 'inbound', text: 'Could you share the warehouse rollout overview?', status: 'received', createdAt: new Date(Date.now() - 18 * 60_000).toISOString(), providerId: 'demo-in-001' },
    { _id: 'c3000000-0000-4000-8000-000000000012', conversationId: 'c3000000-0000-4000-8000-000000000002', phone: '+919800002002', direction: 'outbound', text: 'I have sent a fresh invite link.', status: 'delivered', createdAt: new Date(Date.now() - 4 * 3_600_000).toISOString(), providerId: 'demo-out-001' },
    { _id: 'c3000000-0000-4000-8000-000000000013', conversationId: 'c3000000-0000-4000-8000-000000000002', phone: '+919800002002', direction: 'inbound', text: 'The invite link worked, thank you.', status: 'received', createdAt: new Date(Date.now() - 3 * 3_600_000).toISOString(), providerId: 'demo-in-002' },
  ],
  templates: [
    { _id: 'c3000000-0000-4000-8000-000000000021', name: 'Welcome', templateName: 'welcome_message', language: 'en', body: 'Welcome to Veyraform. How can we help?', active: 'true' },
    { _id: 'c3000000-0000-4000-8000-000000000022', name: 'Appointment reminder', templateName: 'appointment_reminder', language: 'en', body: 'Reminder: your appointment is scheduled for {{1}}.', active: 'true' },
  ],
  'keyword-rules': [
    { _id: 'c3000000-0000-4000-8000-000000000031', keyword: 'urgent', label: 'priority', assignTo: 'Aarav Mehta', active: 'true' },
    { _id: 'c3000000-0000-4000-8000-000000000032', keyword: 'pricing', label: 'sales', assignTo: '', active: 'true' },
  ],
  'automation-runs': [],
};



