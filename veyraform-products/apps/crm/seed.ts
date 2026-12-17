const id = (n: number) => `c1000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const time = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString();
export const seed: Record<string, Record<string, any>[]> = {
  stages: [
    { _id: id(1), name: 'Discovery', position: 0, probability: 15, outcome: 'open' },
    { _id: id(2), name: 'Qualified', position: 1, probability: 35, outcome: 'open' },
    { _id: id(3), name: 'Proposal', position: 2, probability: 60, outcome: 'open' },
    { _id: id(4), name: 'Negotiation', position: 3, probability: 85, outcome: 'open' },
    { _id: id(5), name: 'Won', position: 4, probability: 100, outcome: 'won' },
    { _id: id(6), name: 'Lost', position: 5, probability: 0, outcome: 'lost' },
  ],
  team: [
    { _id: id(10), name: 'Aarav Mehta', email: 'aarav@example.com', role: 'sales-manager', target: 5_000_000, status: 'active' },
    { _id: id(11), name: 'Maya Kapoor', email: 'maya@example.com', role: 'sales-representative', target: 3_000_000, status: 'active' },
    { _id: id(12), name: 'Rohan Shah', email: 'rohan@example.com', role: 'sales-representative', target: 2_500_000, status: 'active' },
  ],
  companies: [
    { _id: id(20), name: 'Northstar Logistics', industry: 'Logistics', email: 'hello@northstar.example', phone: '+91 98000 01001', website: 'https://example.com', address: 'Bengaluru, Karnataka', notes: 'Regional distributor exploring a unified operations platform.' },
    { _id: id(21), name: 'Forma Studio', industry: 'Design and architecture', email: 'studio@forma.example', phone: '+91 98000 01002', address: 'Pune, Maharashtra' },
    { _id: id(22), name: 'Cedar Equipment', industry: 'Equipment rental', email: 'sales@cedar.example', address: 'Hyderabad, Telangana' },
    { _id: id(23), name: 'Orbit Health', industry: 'Healthcare services', email: 'team@orbit.example', address: 'Mumbai, Maharashtra' },
  ],
  contacts: [
    { _id: id(30), name: 'Priya Nair', email: 'priya@northstar.example', phone: '+91 98000 02001', companyId: id(20), jobTitle: 'Operations director', ownerId: id(10), tags: ['decision-maker'], notes: 'Prefers a short written summary before calls.' },
    { _id: id(31), name: 'Kabir Sethi', email: 'kabir@forma.example', phone: '+91 98000 02002', companyId: id(21), jobTitle: 'Co-founder', ownerId: id(11), tags: ['referral'] },
    { _id: id(32), name: 'Ananya Rao', email: 'ananya@cedar.example', phone: '+91 98000 02003', companyId: id(22), jobTitle: 'Managing director', ownerId: id(12) },
    { _id: id(33), name: 'Dev Malhotra', email: 'dev@orbit.example', phone: '+91 98000 02004', companyId: id(23), jobTitle: 'Product lead', ownerId: id(10) },
  ],
  leads: [
    { _id: id(40), name: 'Isha Verma', email: 'isha@haven.example', phone: '+91 98000 03001', company: 'Haven Realty', source: 'referral', status: 'qualified', priority: 'high', ownerId: id(11), followUpAt: time(0.15), estimatedValue: 1_200_000, tags: ['real-estate', 'warm'], notes: 'Needs lead assignment and follow-up workflows for a 12-person team.' },
    { _id: id(41), name: 'Neil Desai', email: 'neil@atlas.example', phone: '+91 98000 03002', company: 'Atlas Trading', source: 'website', status: 'contacted', priority: 'normal', ownerId: id(12), followUpAt: time(1), estimatedValue: 850_000, tags: ['inventory'] },
    { _id: id(42), name: 'Sara Thomas', email: 'sara@frame.example', company: 'Frame Agency', source: 'event', status: 'new', priority: 'normal', ownerId: id(11), estimatedValue: 450_000 },
    { _id: id(43), name: 'Arjun Bose', email: 'arjun@meridian.example', phone: '+91 98000 03004', company: 'Meridian Labs', source: 'partner', status: 'qualified', priority: 'high', ownerId: id(10), followUpAt: time(2), estimatedValue: 2_000_000, notes: 'Budget approved; technical discovery pending.' },
    { _id: id(44), name: 'Leena George', email: 'leena@field.example', company: 'Field Works', source: 'outbound', status: 'contacted', priority: 'low', ownerId: id(12), estimatedValue: 600_000 },
  ],
  deals: [
    { _id: id(50), name: 'Northstar · Operations rollout', contactId: id(30), companyId: id(20), stageId: id(4), value: 2_400_000, closeDate: day(8), ownerId: id(10), notes: 'Three warehouse locations. Final commercial review next week.' },
    { _id: id(51), name: 'Forma · Client workspace', contactId: id(31), companyId: id(21), stageId: id(3), value: 950_000, closeDate: day(14), ownerId: id(11), notes: 'Proposal includes onboarding and one year of support.' },
    { _id: id(52), name: 'Cedar · Rental operations', contactId: id(32), companyId: id(22), stageId: id(2), value: 1_650_000, closeDate: day(24), ownerId: id(12) },
    { _id: id(53), name: 'Orbit · Patient engagement', contactId: id(33), companyId: id(23), stageId: id(1), value: 1_850_000, closeDate: day(35), ownerId: id(10) },
    { _id: id(54), name: 'Northstar · Supplier portal', contactId: id(30), companyId: id(20), stageId: id(2), value: 720_000, closeDate: day(28), ownerId: id(10) },
  ],
  activities: [
    { _id: id(60), name: 'Final commercial review', type: 'meeting', status: 'scheduled', priority: 'high', dueAt: time(0.2), ownerId: id(10), contactId: id(30), dealId: id(50), notes: 'Confirm rollout milestones and support expectations.' },
    { _id: id(61), name: 'Walk through the proposal', type: 'call', status: 'scheduled', priority: 'normal', dueAt: time(1), ownerId: id(11), contactId: id(31), dealId: id(51) },
    { _id: id(62), name: 'Follow up with Isha', type: 'follow-up', status: 'scheduled', priority: 'high', dueAt: time(-0.2), ownerId: id(11), leadId: id(40) },
    { _id: id(63), name: 'Map asset booking workflow', type: 'meeting', status: 'scheduled', priority: 'normal', dueAt: time(2), ownerId: id(12), contactId: id(32), dealId: id(52) },
    { _id: id(64), name: 'Discovery notes sent', type: 'email', status: 'completed', priority: 'normal', dueAt: time(-2), ownerId: id(10), contactId: id(33), dealId: id(53), notes: 'Shared the discovery summary. Email was sent outside this application.' },
  ],
  quotations: [
    { _id: id(70), name: 'QT-1001 · Northstar rollout', contactId: id(30), dealId: id(50), status: 'draft', validUntil: day(14), items: [{ description: 'Operations platform implementation', quantity: 1, unitPrice: 2_000_000, taxBps: 1800 }, { description: 'Warehouse onboarding', quantity: 3, unitPrice: 150_000, taxBps: 1800 }], discount: 50_000, notes: '50% on approval; 50% on launch. Commercial sample only.' },
    { _id: id(71), name: 'QT-1002 · Forma workspace', contactId: id(31), dealId: id(51), status: 'draft', validUntil: day(21), items: [{ description: 'Client workspace setup', quantity: 1, unitPrice: 750_000, taxBps: 1800 }, { description: 'Annual support', quantity: 1, unitPrice: 200_000, taxBps: 1800 }], discount: 0 },
  ],
};
