const id = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (offset: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };
export const seed: Record<string, Record<string, any>[]> = {
  warehouses: [
    { _id: id(1), name: 'Central warehouse', code: 'WH-01', address: 'Sector 63, Noida', notes: 'Demonstration warehouse.' },
    { _id: id(2), name: 'City fulfilment', code: 'WH-02', address: 'Okhla, New Delhi' },
  ],
  suppliers: [
    { _id: id(11), name: 'Arun Mehta', company: 'Northline Industrial', email: 'arun@example.com', phone: '+91 90000 00101', paymentTermsDays: 30 },
    { _id: id(12), name: 'Maya Shah', company: 'Precision Supply Co.', email: 'maya@example.com', phone: '+91 90000 00102', paymentTermsDays: 45 },
  ],
  customers: [
    { _id: id(21), name: 'Priya Nair', company: 'Forma Studios', email: 'priya@example.com', paymentTermsDays: 15 },
    { _id: id(22), name: 'Rohan Kapoor', company: 'Atlas Works', email: 'rohan@example.com', paymentTermsDays: 30 },
  ],
  products: [
    { _id: id(31), name: 'Industrial task light', sku: 'ITL-240', category: 'Lighting', unit: 'unit', costPrice: 145000, sellingPrice: 225000, taxBps: 1800, reorderPoint: 20, status: 'active', notes: 'Adjustable arm · 24 W' },
    { _id: id(32), name: 'Precision tool set', sku: 'PTS-042', category: 'Tools', unit: 'set', costPrice: 320000, sellingPrice: 485000, taxBps: 1800, reorderPoint: 12, status: 'active', notes: '42-piece metric toolkit' },
    { _id: id(33), name: 'Workshop cable · 10 m', sku: 'WSC-010', category: 'Electrical', unit: 'roll', costPrice: 68000, sellingPrice: 105000, taxBps: 1800, reorderPoint: 40, status: 'active' },
    { _id: id(34), name: 'Safety helmet', sku: 'SHM-001', category: 'Safety', unit: 'unit', costPrice: 22000, sellingPrice: 39000, taxBps: 1800, reorderPoint: 30, status: 'active' },
    { _id: id(35), name: 'Digital multimeter', sku: 'DMM-600', category: 'Tools', unit: 'unit', costPrice: 190000, sellingPrice: 285000, taxBps: 1800, reorderPoint: 10, status: 'active' },
  ],
  'stock-movements': [
    { _id: id(41), productId: id(31), toWarehouseId: id(1), type: 'receipt', quantity: 12, reason: 'Demo opening inventory' },
    { _id: id(42), productId: id(32), toWarehouseId: id(1), type: 'receipt', quantity: 38, reason: 'Demo opening inventory' },
    { _id: id(43), productId: id(33), toWarehouseId: id(1), type: 'receipt', quantity: 84, reason: 'Demo opening inventory' },
    { _id: id(44), productId: id(34), toWarehouseId: id(1), type: 'receipt', quantity: 160, reason: 'Demo opening inventory' },
    { _id: id(45), productId: id(35), toWarehouseId: id(1), type: 'receipt', quantity: 8, reason: 'Demo opening inventory' },
    { _id: id(46), productId: id(32), fromWarehouseId: id(1), toWarehouseId: id(2), type: 'transfer', quantity: 6, reason: 'Demo city warehouse allocation' },
  ],
  'purchase-orders': [
    { _id: id(51), number: 'PO-2026-001', supplierId: id(11), warehouseId: id(1), expectedDate: day(3), status: 'draft',
      items: [{ productId: id(31), quantity: 40, unitPrice: 145000, taxBps: 1800 }, { productId: id(35), quantity: 15, unitPrice: 190000, taxBps: 1800 }], notes: 'Replenishment for November demand. Confirm, then receive to update stock.' },
    { _id: id(52), number: 'PO-2026-002', supplierId: id(12), warehouseId: id(2), expectedDate: day(7), status: 'draft',
      items: [{ productId: id(34), quantity: 100, unitPrice: 22000, taxBps: 1800 }] },
  ],
  'sales-orders': [
    { _id: id(61), number: 'SO-2026-014', customerId: id(21), warehouseId: id(1), expectedDate: day(1), status: 'draft',
      items: [{ productId: id(32), quantity: 4, unitPrice: 485000, taxBps: 1800 }, { productId: id(34), quantity: 20, unitPrice: 39000, taxBps: 1800 }], notes: 'Site fit-out materials. Confirm, then dispatch.' },
    { _id: id(62), number: 'SO-2026-015', customerId: id(22), warehouseId: id(1), expectedDate: day(2), status: 'draft',
      items: [{ productId: id(33), quantity: 12, unitPrice: 105000, taxBps: 1800, discountBps: 500 }] },
  ],
  invoices: [
    { _id: id(71), number: 'INV-2026-007', type: 'sales', customerId: id(21), status: 'issued', issuedDate: day(-14), dueDate: day(1),
      items: [{ productId: id(32), quantity: 8, unitPrice: 485000, taxBps: 1800 }] },
    { _id: id(72), number: 'INV-2026-008', type: 'sales', customerId: id(22), status: 'issued', issuedDate: day(-5), dueDate: day(25),
      items: [{ productId: id(34), quantity: 50, unitPrice: 39000, taxBps: 1800 }, { productId: id(33), quantity: 20, unitPrice: 105000, taxBps: 1800 }] },
    { _id: id(73), number: 'BILL-2026-005', type: 'purchase', supplierId: id(11), status: 'issued', issuedDate: day(-10), dueDate: day(20),
      items: [{ productId: id(32), quantity: 38, unitPrice: 320000, taxBps: 1800 }] },
  ],
  payments: [{ _id: id(81), invoiceId: id(71), reference: 'DEMO-BANK-001', amount: 2000000, date: day(-7), method: 'bank' }],
  expenses: [
    { _id: id(91), description: 'Warehouse lease', category: 'Facilities', amount: 4500000, date: day(-12) },
    { _id: id(92), description: 'Local delivery charges', category: 'Logistics', amount: 185000, date: day(-3) },
  ],
};
