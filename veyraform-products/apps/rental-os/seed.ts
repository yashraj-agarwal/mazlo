const uid = (part: number, n: number) => `50000000-0000-4000-8${part.toString().padStart(3, '0')}-${n.toString().padStart(12, '0')}`;
const at = (days: number, hour = 10) => { const date = new Date(); date.setUTCDate(date.getUTCDate() + days); date.setUTCHours(hour, 0, 0, 0); return date.toISOString(); };

export const seed: Record<string, Record<string, any>[]> = {
  customers: [
    { _id: uid(1, 1), name: 'Aarav Mehta', company: 'Northline Civil Works', email: 'aarav@example.test', phone: '+91 90000 01001', address: 'Plot 18, Industrial Estate, Pune', verification: 'reviewed', notes: 'Site supervisor. Call 30 minutes before delivery.' },
    { _id: uid(1, 2), name: 'Nisha Shah', company: 'Studio Field', email: 'nisha@example.test', phone: '+91 90000 01002', address: '45 Studio Road, Mumbai', verification: 'reviewed' },
    { _id: uid(1, 3), name: 'Kabir Rao', company: 'Atlas Events', email: 'kabir@example.test', phone: '+91 90000 01003', verification: 'pending' },
    { _id: uid(1, 4), name: 'Priya Nair', company: 'Evergreen Landscapes', email: 'priya@example.test', phone: '+91 90000 01004', verification: 'reviewed' },
  ],
  assets: [
    { _id: uid(2, 1), name: 'JCB 3DX Backhoe', assetCode: 'EQ-001', serialNumber: 'DEMO-JCB-001', category: 'Earthmoving', dailyRate: 850000, depositRequired: 2500000, purchasePrice: 320000000, condition: 'good', status: 'active', specifications: '4WD · 76 hp · Standard bucket' },
    { _id: uid(2, 2), name: 'Toyota Hilux', assetCode: 'VH-002', serialNumber: 'DEMO-VH-002', category: 'Vehicles', dailyRate: 450000, depositRequired: 1500000, purchasePrice: 310000000, condition: 'excellent', status: 'active', specifications: 'Double cab · Diesel · 4×4' },
    { _id: uid(2, 3), name: 'Atlas 45 kVA Generator', assetCode: 'EQ-003', serialNumber: 'DEMO-GEN-003', category: 'Power', dailyRate: 280000, depositRequired: 1000000, purchasePrice: 62000000, condition: 'good', status: 'active', specifications: 'Silent canopy · Three phase · 45 kVA' },
    { _id: uid(2, 4), name: 'Husqvarna Plate Compactor', assetCode: 'EQ-004', serialNumber: 'DEMO-PC-004', category: 'Compaction', dailyRate: 160000, depositRequired: 500000, purchasePrice: 17000000, condition: 'good', status: 'active', specifications: '90 kg · Forward plate · Petrol' },
    { _id: uid(2, 5), name: 'Genie GS-1930 Scissor Lift', assetCode: 'EQ-005', serialNumber: 'DEMO-SL-005', category: 'Access', dailyRate: 550000, depositRequired: 2000000, purchasePrice: 95000000, condition: 'excellent', status: 'active', specifications: '7.8 m working height · Electric' },
    { _id: uid(2, 6), name: 'Bosch Demolition Hammer', assetCode: 'TL-006', serialNumber: 'DEMO-DH-006', category: 'Tools', dailyRate: 85000, depositRequired: 250000, purchasePrice: 9500000, condition: 'fair', status: 'active', specifications: '16 kg · 1750 W · 41 J impact' },
    { _id: uid(2, 7), name: 'Mahindra Bolero Pickup', assetCode: 'VH-007', serialNumber: 'DEMO-VH-007', category: 'Vehicles', dailyRate: 320000, depositRequired: 1200000, purchasePrice: 105000000, condition: 'good', status: 'active', specifications: '1.3 tonne payload · Diesel' },
    { _id: uid(2, 8), name: 'Honda Water Pump', assetCode: 'EQ-008', serialNumber: 'DEMO-WP-008', category: 'Pumps', dailyRate: 95000, depositRequired: 300000, purchasePrice: 4800000, condition: 'damaged', status: 'active', specifications: '3 inch · Petrol · Requires seal replacement' },
  ],
  bookings: [
    { _id: uid(3, 1), reference: 'RNT-2041', customerId: uid(1, 1), assetId: uid(2, 1), startAt: at(-1), endAt: at(3), status: 'confirmed', taxBasisPoints: 1800, notes: 'Deliver to west gate. Operator arranged by customer.' },
    { _id: uid(3, 2), reference: 'RNT-2042', customerId: uid(1, 2), assetId: uid(2, 2), startAt: at(1), endAt: at(5), status: 'confirmed', taxBasisPoints: 1800, notes: 'Location scouting; pickup at depot.' },
    { _id: uid(3, 3), reference: 'RNT-2043', customerId: uid(1, 3), assetId: uid(2, 3), startAt: at(2), endAt: at(4), status: 'confirmed', taxBasisPoints: 1800, notes: 'Outdoor festival. Include cable set.' },
    { _id: uid(3, 4), reference: 'RNT-2044', customerId: uid(1, 4), assetId: uid(2, 4), startAt: at(3), endAt: at(6), status: 'enquiry', notes: 'Awaiting site access confirmation.' },
    { _id: uid(3, 5), reference: 'RNT-2045', customerId: uid(1, 1), assetId: uid(2, 5), startAt: at(4), endAt: at(8), status: 'confirmed', taxBasisPoints: 1800 },
  ],
  maintenance: [
    { _id: uid(4, 1), reference: 'SRV-018', assetId: uid(2, 6), startAt: at(1), endAt: at(3), status: 'scheduled', cost: 125000, notes: 'Brush replacement and safety test.' },
    { _id: uid(4, 2), reference: 'SRV-019', assetId: uid(2, 8), startAt: at(-1), endAt: at(2), status: 'in_progress', cost: 85000, notes: 'Replace mechanical seal and pressure-test.' },
  ],
  contracts: [ { _id: uid(5, 1), reference: 'CTR-2041', bookingId: uid(3, 1), status: 'draft', terms: 'The asset remains the property of the rental company. The customer is responsible for safe operation, fuel, agreed return time, and documented damage beyond normal wear. Late days are charged at the agreed daily rate.' } ],
  payments: [ { _id: uid(6, 1), reference: 'DEP-1001', bookingId: uid(3, 1), kind: 'deposit', amount: 2500000, method: 'bank', paidAt: at(-1), notes: 'Demo deposit receipt.' } ],
};
