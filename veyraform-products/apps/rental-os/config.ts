import type { ProductDefinition } from '../../packages/shared/types.js';

export const definition: ProductDefinition = {
  id: 'rental-os', name: 'Rental OS', icon: 'Truck', tagline: 'Every asset. Every rental. In view.',
  description: 'Control availability, contracts, dispatch and returns from one operating desk.',
  highlights: ['Conflict-protected reservations', 'Dispatch & return inspections', 'Asset profitability'],
  resources: [
    { key: 'assets', label: 'Fleet & equipment', singular: 'asset', titleField: 'name', statusField: 'status', description: 'Your individually tracked rental assets, rates and operating condition.', columns: ['name', 'assetCode', 'category', 'dailyRate', 'condition', 'status'], fields: [
      { key: 'name', label: 'Asset name', required: true }, { key: 'assetCode', label: 'Asset ID', required: true },
      { key: 'serialNumber', label: 'Serial / registration number' }, { key: 'category', label: 'Category', required: true },
      { key: 'specifications', label: 'Specifications', type: 'textarea' }, { key: 'purchasePrice', label: 'Purchase price', type: 'money', min: 0 },
      { key: 'dailyRate', label: 'Daily rental rate', type: 'money', required: true, min: 0 }, { key: 'depositRequired', label: 'Default deposit', type: 'money', min: 0 },
      { key: 'condition', label: 'Condition', type: 'select', options: ['excellent', 'good', 'fair', 'damaged'], required: true },
      { key: 'status', label: 'Lifecycle', type: 'select', options: ['active', 'retired'], required: true },
    ] },
    { key: 'bookings', label: 'Reservations', singular: 'booking', titleField: 'reference', statusField: 'status', stages: ['enquiry', 'confirmed', 'dispatched', 'returned', 'cancelled'], description: 'Reserve an asset with database-enforced protection against overlapping rentals.', columns: ['reference', 'customerId', 'assetId', 'startAt', 'endAt', 'total', 'status'], fields: [
      { key: 'reference', label: 'Booking reference', required: true }, { key: 'customerId', label: 'Customer', reference: 'customers', required: true },
      { key: 'assetId', label: 'Asset', reference: 'assets', required: true }, { key: 'startAt', label: 'Rental starts', type: 'datetime', required: true },
      { key: 'endAt', label: 'Return due', type: 'datetime', required: true },
      { key: 'discount', label: 'Discount', type: 'money', min: 0, help: 'Fixed discount, applied before tax.' },
      { key: 'taxBasisPoints', label: 'Tax (basis points)', type: 'number', min: 0, help: '1800 = 18%. Configure to match your business.' },
      { key: 'depositRequired', label: 'Deposit required', type: 'money', min: 0 },
      { key: 'status', label: 'Status', type: 'select', options: ['enquiry', 'confirmed', 'dispatched', 'returned', 'cancelled'], required: true },
      { key: 'notes', label: 'Dispatch / delivery instructions', type: 'textarea' },
      { key: 'dailyRate', label: 'Agreed daily rate', type: 'money', readOnly: true }, { key: 'rentalDays', label: 'Billable days', type: 'number', readOnly: true },
      { key: 'total', label: 'Rental total', type: 'money', readOnly: true }, { key: 'lateCharge', label: 'Late charge', type: 'money', readOnly: true },
      { key: 'damageCharge', label: 'Damage charge', type: 'money', readOnly: true }, { key: 'depositPaid', label: 'Deposit collected', type: 'money', readOnly: true },
      { key: 'depositRefundDue', label: 'Deposit refund due', type: 'money', readOnly: true }, { key: 'balanceDue', label: 'Balance due', type: 'money', readOnly: true },
    ] },
    { key: 'customers', label: 'Customers', singular: 'customer', titleField: 'name', description: 'Customer details and document references. Upload sensitive identity files only with appropriate consent.', columns: ['name', 'company', 'email', 'phone', 'verification'], fields: [
      { key: 'name', label: 'Customer name', required: true }, { key: 'company', label: 'Company' }, { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Phone', type: 'tel', required: true }, { key: 'address', label: 'Billing / delivery address', type: 'textarea' },
      { key: 'verification', label: 'Identity review', type: 'select', options: ['pending', 'reviewed'], help: 'Manual review only; not an automated KYC check.' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ] },
    { key: 'contracts', label: 'Contracts', singular: 'contract', titleField: 'reference', statusField: 'status', description: 'Rental terms with an immutable pricing snapshot when issued. Export a printable document from the record.', columns: ['reference', 'bookingId', 'status', 'issuedAt'], fields: [
      { key: 'reference', label: 'Contract reference', required: true }, { key: 'bookingId', label: 'Reservation', reference: 'bookings', required: true },
      { key: 'terms', label: 'Rental terms', type: 'textarea', required: true }, { key: 'status', label: 'Status', type: 'select', options: ['draft', 'issued', 'accepted_manual', 'void'], required: true },
      { key: 'acceptedBy', label: 'Accepted by (manual record)' }, { key: 'snapshot', label: 'Issued contract details', type: 'json', readOnly: true },
      { key: 'issuedAt', label: 'Issued at', type: 'datetime', readOnly: true },
    ] },
    { key: 'inspections', label: 'Return inspections', singular: 'inspection', titleField: 'reference', description: 'Record the return condition before closing a dispatched rental. Saved inspections are immutable.', columns: ['reference', 'bookingId', 'condition', 'damageCharge', 'inspectedAt'], fields: [
      { key: 'reference', label: 'Inspection reference', required: true }, { key: 'bookingId', label: 'Reservation', reference: 'bookings', required: true },
      { key: 'condition', label: 'Return condition', type: 'select', options: ['excellent', 'good', 'fair', 'damaged'], required: true },
      { key: 'checklist', label: 'Inspection checklist', type: 'json', help: 'Object of item names and inspection notes.' },
      { key: 'damageCharge', label: 'Agreed damage charge', type: 'money', min: 0 }, { key: 'notes', label: 'Damage / return notes', type: 'textarea' },
      { key: 'inspectedAt', label: 'Inspected at', type: 'datetime', readOnly: true },
    ] },
    { key: 'maintenance', label: 'Maintenance', singular: 'service', titleField: 'reference', statusField: 'status', description: 'Scheduled maintenance reserves the asset and prevents bookings during downtime.', columns: ['reference', 'assetId', 'startAt', 'endAt', 'cost', 'status'], fields: [
      { key: 'reference', label: 'Service reference', required: true }, { key: 'assetId', label: 'Asset', reference: 'assets', required: true },
      { key: 'startAt', label: 'Downtime starts', type: 'datetime', required: true }, { key: 'endAt', label: 'Ready by', type: 'datetime', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['scheduled', 'in_progress', 'completed', 'cancelled'], required: true },
      { key: 'cost', label: 'Service cost', type: 'money', min: 0 }, { key: 'notes', label: 'Work / service history', type: 'textarea', required: true },
    ] },
    { key: 'payments', label: 'Receipts & deposits', singular: 'payment', titleField: 'reference', description: 'An immutable cash ledger. Refunds are separate entries so the original receipt remains auditable.', columns: ['reference', 'bookingId', 'kind', 'amount', 'paidAt'], fields: [
      { key: 'reference', label: 'Receipt reference', required: true }, { key: 'bookingId', label: 'Reservation', reference: 'bookings', required: true },
      { key: 'kind', label: 'Payment type', type: 'select', options: ['rental', 'deposit', 'deposit_refund', 'rental_refund'], required: true },
      { key: 'amount', label: 'Amount', type: 'money', required: true, min: 1 }, { key: 'method', label: 'Method', type: 'select', options: ['bank', 'cash', 'card', 'other'], required: true },
      { key: 'paidAt', label: 'Payment date', type: 'datetime', required: true }, { key: 'notes', label: 'Transaction reference / notes', type: 'textarea' },
    ] },
  ],
};
