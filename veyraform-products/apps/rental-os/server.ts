import { z } from 'zod';
import { AppError, type ProductModule, type ServiceContext } from '../../packages/server/contracts.js';
import type { EntityRecord } from '../../packages/shared/types.js';
import { definition } from './config.js';
import { bookingTransitions, rentalPrice, returnSettlement, DAY_MS } from './logic.js';
import { seed } from './seed.js';

const text = z.string().trim().max(4000);
const name = text.min(1).max(160);
const money = z.coerce.number().int().min(0).max(1_000_000_000_000);
const date = z.string().refine(value => Number.isFinite(Date.parse(value)), 'Enter a valid date and time.').transform(value => new Date(value).toISOString());
const id = z.string().uuid();
const condition = z.enum(['excellent', 'good', 'fair', 'damaged']);
const optionalText = text.default('');
const forbidden = (message: string): never => { throw new AppError(409, message, 'INVALID_TRANSITION'); };
const writable = (ctx: ServiceContext) => { if (!['admin', 'manager', 'member'].includes(ctx.user.role)) throw new AppError(403, 'You do not have permission to manage rentals.'); };

async function lockAsset(ctx: ServiceContext, assetId: string) {
  await ctx.tx.query('SELECT id FROM records WHERE tenant_id = $1 AND id = $2 AND product = $3 AND resource = $4 FOR UPDATE', [ctx.user.tenantId, assetId, 'rental-os', 'assets']);
  return ctx.get('assets', assetId);
}

async function unique(ctx: ServiceContext, resource: string, field: string, value: string, previous?: EntityRecord) {
  const duplicate = (await ctx.list(resource)).find(row => row.id !== previous?.id && String(row.data[field]).toLowerCase() === value.toLowerCase());
  if (duplicate) throw new AppError(409, `${field === 'assetCode' ? 'Asset ID' : 'Reference'} already exists.`, 'DUPLICATE_RECORD');
}

async function noLinkedRecords(ctx: ServiceContext, resource: string, field: string, targetId: string) {
  if ((await ctx.list(resource)).some(row => row.data[field] === targetId)) throw new AppError(409, `This record has linked ${resource}. Preserve its history instead of deleting it.`, 'RECORD_IN_USE');
}

async function saveReservation(ctx: ServiceContext, record: EntityRecord, source: 'booking' | 'maintenance', active: boolean) {
  if (!active) { await ctx.tx.query('DELETE FROM rental_reservations WHERE tenant_id = $1 AND record_id = $2', [ctx.user.tenantId, record.id]); return; }
  try {
    await ctx.tx.query(`INSERT INTO rental_reservations (tenant_id, record_id, asset_id, source, starts_at, ends_at)
      VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (tenant_id,record_id) DO UPDATE
      SET asset_id=EXCLUDED.asset_id, source=EXCLUDED.source, starts_at=EXCLUDED.starts_at, ends_at=EXCLUDED.ends_at`,
    [ctx.user.tenantId, record.id, record.data.assetId, source, record.data.startAt, record.data.endAt]);
  } catch (error: any) {
    if (error.code === '23P01') throw new AppError(409, 'This asset is already reserved or in maintenance during the selected period. Choose different dates or another asset.', 'AVAILABILITY_CONFLICT');
    throw error;
  }
}

async function paymentTotals(ctx: ServiceContext, bookingId?: string) {
  const payments = bookingId ? (await ctx.list('payments')).filter(row => row.data.bookingId === bookingId) : [];
  const sum = (kind: string) => payments.filter(row => row.data.kind === kind).reduce((total, row) => total + row.data.amount, 0);
  return { rentalPaid: sum('rental') - sum('rental_refund'), depositPaid: sum('deposit'), depositRefunded: sum('deposit_refund') };
}

export const productModule: ProductModule = {
  definition,
  seed,
  readActions: ['availability', 'report'],
  resources: {
    customers: {
      schema: z.object({ name, company: optionalText, email: z.union([z.email(), z.literal('')]).default(''), phone: text.min(5).max(40), address: optionalText, verification: z.enum(['pending', 'reviewed']).default('pending'), notes: optionalText }),
      async beforeDelete(ctx, record) { await noLinkedRecords(ctx, 'bookings', 'customerId', record.id); },
    },
    assets: {
      schema: z.object({ name, assetCode: name, serialNumber: optionalText, category: name, specifications: optionalText, purchasePrice: money.default(0), dailyRate: money.positive(), depositRequired: money.default(0), condition: condition.default('good'), status: z.enum(['active', 'retired']).default('active') }),
      async beforeSave(ctx, data, previous) {
        await unique(ctx, 'assets', 'assetCode', data.assetCode, previous);
        if (previous && (data.status === 'retired' || data.condition === 'damaged')) {
          const reservations = await ctx.tx.query('SELECT record_id FROM rental_reservations WHERE tenant_id=$1 AND asset_id=$2 LIMIT 1', [ctx.user.tenantId, previous.id]);
          if (reservations.rows.length) forbidden('Resolve active reservations before retiring or marking this asset damaged.');
        }
        return data;
      },
      async beforeDelete(ctx, record) { await noLinkedRecords(ctx, 'bookings', 'assetId', record.id); await noLinkedRecords(ctx, 'maintenance', 'assetId', record.id); },
    },
    bookings: {
      schema: z.object({ reference: name, customerId: id, assetId: id, startAt: date, endAt: date, status: z.enum(['enquiry', 'confirmed', 'dispatched', 'returned', 'cancelled']).default('enquiry'), discount: money.default(0), taxBasisPoints: z.coerce.number().int().min(0).max(10000).default(0), depositRequired: money.optional(), notes: optionalText,
        dailyRate: money.optional(), rentalDays: z.number().optional(), subtotal: money.optional(), tax: money.optional(), total: money.optional(), returnedAt: date.optional(), dispatchedAt: date.optional(), lateCharge: money.optional(), damageCharge: money.optional(), depositPaid: money.optional(), rentalPaid: z.number().optional(), depositRefunded: money.optional(), depositApplied: money.optional(), depositRefundDue: money.optional(), balanceDue: money.optional(), lateDays: z.number().optional() }),
      async beforeSave(ctx, data, previous) {
        await unique(ctx, 'bookings', 'reference', data.reference, previous);
        await ctx.get('customers', data.customerId);
        const asset = await lockAsset(ctx, data.assetId);
        if (!previous && !['enquiry', 'confirmed'].includes(data.status)) forbidden('A new reservation must start as an enquiry or confirmed booking.');
        if (previous && !bookingTransitions[previous.data.status]?.includes(data.status)) forbidden(`Cannot change a ${previous.data.status} rental to ${data.status}.`);
        const wasLocked = previous && ['dispatched', 'returned', 'cancelled'].includes(previous.data.status);
        if (wasLocked && ['assetId', 'customerId', 'startAt', 'endAt', 'discount', 'taxBasisPoints', 'depositRequired'].some(key => data[key] !== previous.data[key])) forbidden('The rental terms are locked after dispatch or closure.');
        if (['confirmed', 'dispatched'].includes(data.status) && (asset.data.status !== 'active' || asset.data.condition === 'damaged')) forbidden('This asset is retired or damaged and cannot be rented.');
        const dailyRate = previous?.data.dailyRate ?? asset.data.dailyRate;
        let price;
        try { price = rentalPrice(data.startAt, data.endAt, dailyRate, data.discount, data.taxBasisPoints); }
        catch (error: any) { throw new AppError(422, error.message); }
        const result: Record<string, any> = { ...data, ...price, dailyRate, depositRequired: data.depositRequired ?? asset.data.depositRequired, dispatchedAt: previous?.data.dispatchedAt, returnedAt: previous?.data.returnedAt, damageCharge: previous?.data.damageCharge ?? 0, lateCharge: previous?.data.lateCharge ?? 0, ...await paymentTotals(ctx, previous?.id) };
        if (data.status === 'dispatched' && previous?.data.status !== 'dispatched') {
          if (Date.now() < Date.parse(data.startAt)) forbidden('Dispatch is available once the scheduled rental period starts.');
          if (Date.now() >= Date.parse(data.endAt)) forbidden('The reserved period has ended. Adjust the booking dates before dispatch.');
          const out = (await ctx.list('bookings')).find(row => row.id !== previous?.id && row.data.assetId === data.assetId && row.data.status === 'dispatched');
          if (out) forbidden(`This asset has not been returned from ${out.data.reference}.`);
          const maintenance = (await ctx.list('maintenance')).find(row => row.data.assetId === data.assetId && row.data.status === 'in_progress');
          if (maintenance) forbidden(`This asset is still in maintenance (${maintenance.data.reference}).`);
          result.dispatchedAt = new Date().toISOString();
        }
        if (data.status === 'returned' && previous?.data.status !== 'returned') {
          const inspections = (await ctx.list('inspections')).filter(row => row.data.bookingId === previous?.id);
          if (!inspections.length) forbidden('Complete a return inspection before closing this rental.');
          const inspection = inspections.sort((a, b) => Date.parse(b.data.inspectedAt) - Date.parse(a.data.inspectedAt))[0];
          result.returnedAt = new Date().toISOString();
          result.damageCharge = inspection.data.damageCharge;
        }
        if (result.returnedAt) Object.assign(result, returnSettlement(result as any));
        else Object.assign(result, { depositApplied: 0, depositRefundDue: result.status === 'cancelled' ? Math.max(0, result.depositPaid - result.depositRefunded) : 0, balanceDue: result.status === 'cancelled' ? 0 : Math.max(0, result.total - result.rentalPaid) });
        return result;
      },
      async afterSave(ctx, record, previous) {
        await saveReservation(ctx, record, 'booking', ['confirmed', 'dispatched'].includes(record.data.status));
        if (record.data.status === 'returned' && previous?.data.status !== 'returned') {
          const inspection = (await ctx.list('inspections')).filter(row => row.data.bookingId === record.id).sort((a, b) => Date.parse(b.data.inspectedAt) - Date.parse(a.data.inspectedAt))[0];
          if (inspection) {
            // Retain future reservations for operator resolution, but a damaged asset cannot be dispatched again.
            await ctx.tx.query(`UPDATE records SET data=jsonb_set(data,'{condition}',to_jsonb($3::text)), version=version+1, updated_at=now() WHERE tenant_id=$1 AND id=$2 AND product='rental-os' AND resource='assets'`, [ctx.user.tenantId, record.data.assetId, inspection.data.condition]);
            await ctx.audit('rental.return_condition_recorded', 'assets', record.data.assetId, { bookingId: record.id, condition: inspection.data.condition, damageCharge: inspection.data.damageCharge });
          }
        }
        if (previous?.data.status !== record.data.status) await ctx.audit('rental.status_changed', 'bookings', record.id, { from: previous?.data.status ?? null, to: record.data.status });
      },
      async beforeDelete(ctx, record) {
        if (record.data.status !== 'enquiry') forbidden('Only an enquiry can be deleted. Cancel a reservation to preserve its history.');
        await noLinkedRecords(ctx, 'payments', 'bookingId', record.id); await noLinkedRecords(ctx, 'contracts', 'bookingId', record.id); await noLinkedRecords(ctx, 'inspections', 'bookingId', record.id);
      },
    },
    maintenance: {
      schema: z.object({ reference: name, assetId: id, startAt: date, endAt: date, status: z.enum(['scheduled', 'in_progress', 'completed', 'cancelled']).default('scheduled'), cost: money.default(0), notes: text.min(1) }),
      async beforeSave(ctx, data, previous) {
        await unique(ctx, 'maintenance', 'reference', data.reference, previous);
        await lockAsset(ctx, data.assetId);
        if (Date.parse(data.endAt) <= Date.parse(data.startAt)) throw new AppError(422, 'Maintenance end must be after its start.');
        if (previous && ['completed', 'cancelled'].includes(previous.data.status) && JSON.stringify(data) !== JSON.stringify(previous.data)) forbidden('Closed maintenance records cannot be changed.');
        if (data.status === 'in_progress' && (await ctx.list('bookings')).some(row => row.data.assetId === data.assetId && row.data.status === 'dispatched')) forbidden('Return this asset before starting maintenance.');
        return data;
      },
      async afterSave(ctx, record) { await saveReservation(ctx, record, 'maintenance', ['scheduled', 'in_progress'].includes(record.data.status)); },
      async beforeDelete(_ctx, record) { if (record.data.status !== 'cancelled') forbidden('Cancel the service to preserve the asset maintenance history.'); },
    },
    contracts: {
      schema: z.object({ reference: name, bookingId: id, terms: text.min(10), status: z.enum(['draft', 'issued', 'accepted_manual', 'void']).default('draft'), acceptedBy: optionalText, issuedAt: date.optional(), snapshot: z.record(z.string(), z.any()).optional() }),
      async beforeSave(ctx, data, previous) {
        await unique(ctx, 'contracts', 'reference', data.reference, previous);
        const booking = await ctx.get('bookings', data.bookingId);
        if (!previous && data.status !== 'draft') forbidden('Create a draft contract before issuing it.');
        if (previous?.data.status === 'void') forbidden('Voided contracts cannot be edited.');
        if (previous && previous.data.status !== 'draft' && ['bookingId', 'terms'].some(key => data[key] !== previous.data[key])) forbidden('Issued contract terms are immutable. Void the document and create a replacement.');
        if (previous && previous.data.status !== 'draft' && data.status === 'draft') forbidden('An issued contract cannot return to draft.');
        if (data.status === 'accepted_manual' && (!data.acceptedBy || previous?.data.status === 'draft')) forbidden('Issue the contract first and record the name of the person who accepted it.');
        const customer = await ctx.get('customers', booking.data.customerId);
        const asset = await ctx.get('assets', booking.data.assetId);
        return { ...data, issuedAt: previous?.data.issuedAt ?? (data.status === 'issued' ? new Date().toISOString() : undefined), snapshot: previous?.data.snapshot ?? (data.status === 'issued' ? { booking: booking.data, customer: customer.data, asset: asset.data, terms: data.terms } : undefined) };
      },
      async beforeDelete(_ctx, record) { if (record.data.status !== 'draft') forbidden('Only draft contracts can be deleted.'); },
    },
    inspections: {
      schema: z.object({ reference: name, bookingId: id, condition, checklist: z.record(z.string(), z.union([z.string().max(300), z.boolean()])).default({}), damageCharge: money.default(0), notes: optionalText, inspectedAt: date.optional() }),
      async beforeSave(ctx, data, previous) {
        if (previous) forbidden('Saved inspections are immutable. Create another inspection to correct a mistake before return.');
        const booking = await ctx.get('bookings', data.bookingId);
        if (booking.data.status !== 'dispatched') forbidden('Inspect a dispatched rental before completing its return.');
        if (data.damageCharge > 0 && !data.notes.trim()) throw new AppError(422, 'Document the reason for the damage charge.');
        return { ...data, inspectedAt: new Date().toISOString() };
      },
      async beforeDelete() { forbidden('Inspections form part of the rental audit history and cannot be deleted.'); },
    },
    payments: {
      schema: z.object({ reference: name, bookingId: id, kind: z.enum(['rental', 'deposit', 'deposit_refund', 'rental_refund']), amount: money.positive(), method: z.enum(['bank', 'cash', 'card', 'other']), paidAt: date, notes: optionalText }),
      async beforeSave(ctx, data, previous) {
        if (previous) forbidden('Payment entries are immutable. Record a refund to correct a receipt.');
        await unique(ctx, 'payments', 'reference', data.reference);
        await ctx.tx.query('SELECT id FROM records WHERE tenant_id=$1 AND id=$2 FOR UPDATE', [ctx.user.tenantId, data.bookingId]);
        const booking = await ctx.get('bookings', data.bookingId);
        const totals = await paymentTotals(ctx, booking.id);
        if (data.kind === 'deposit_refund' && !['returned', 'cancelled'].includes(booking.data.status)) forbidden('Return or cancel the rental before refunding its deposit.');
        if (data.kind === 'deposit_refund' && data.amount > (booking.data.depositRefundDue ?? 0)) forbidden('Refund exceeds the deposit settlement amount.');
        if (data.kind === 'rental_refund' && data.amount > totals.rentalPaid) forbidden('Refund exceeds the rental payments received.');
        if (data.kind === 'deposit' && data.amount + totals.depositPaid > booking.data.depositRequired) forbidden('Deposit payments exceed the agreed deposit.');
        if (data.kind === 'rental' && data.amount > booking.data.balanceDue) forbidden('Payment exceeds the outstanding rental balance.');
        if (['enquiry', 'cancelled'].includes(booking.data.status) && ['rental', 'deposit'].includes(data.kind)) forbidden('Confirm a reservation before receiving payment.');
        return data;
      },
      async afterSave(ctx, record) { const booking = await ctx.get('bookings', record.data.bookingId); await ctx.update('bookings', booking.id, booking.data); },
      async beforeDelete() { forbidden('Payment entries cannot be deleted. Record a refund instead.'); },
    },
  },
  actions: {
    async dispatch(ctx, payload) { writable(ctx); const { bookingId } = z.object({ bookingId: id }).parse(payload); const booking = await ctx.get('bookings', bookingId); if (booking.data.status !== 'confirmed') forbidden('Only confirmed bookings can be dispatched.'); return ctx.update('bookings', bookingId, { ...booking.data, status: 'dispatched' }); },
    async return(ctx, payload) {
      writable(ctx);
      const input = z.object({ bookingId: id, condition, damageCharge: money.default(0), notes: text.default(''), checklist: z.record(z.string(), z.union([z.string(), z.boolean()])).default({}) }).parse(payload);
      await ctx.tx.query('SELECT id FROM records WHERE tenant_id=$1 AND id=$2 FOR UPDATE', [ctx.user.tenantId, input.bookingId]);
      const booking = await ctx.get('bookings', input.bookingId);
      if (booking.data.status !== 'dispatched') forbidden('Only dispatched bookings can be returned.');
      await ctx.create('inspections', { reference: `RET-${booking.data.reference}-${Date.now()}`, ...input });
      return ctx.update('bookings', booking.id, { ...booking.data, status: 'returned' });
    },
    async availability(ctx, payload) {
      const input = z.object({ startAt: date, endAt: date }).parse(payload);
      if (Date.parse(input.endAt) <= Date.parse(input.startAt)) throw new AppError(422, 'End must follow start.');
      const conflicts = await ctx.tx.query<{ asset_id: string }>('SELECT asset_id FROM rental_reservations WHERE tenant_id=$1 AND tstzrange(starts_at, ends_at,\'[)\') && tstzrange($2::timestamptz,$3::timestamptz,\'[)\')', [ctx.user.tenantId, input.startAt, input.endAt]);
      const busy = new Set(conflicts.rows.map(row => row.asset_id));
      if (Date.parse(input.startAt) <= Date.now()) {
        for (const row of (await ctx.list('bookings')).filter(row => row.data.status === 'dispatched')) busy.add(row.data.assetId);
        for (const row of (await ctx.list('maintenance')).filter(row => row.data.status === 'in_progress')) busy.add(row.data.assetId);
      }
      return { available: (await ctx.list('assets')).filter(row => row.data.status === 'active' && row.data.condition !== 'damaged' && !busy.has(row.id)), unavailableIds: [...busy] };
    },
    async report(ctx) {
      const [assets, bookings, maintenance, payments] = await Promise.all(['assets', 'bookings', 'maintenance', 'payments'].map(resource => ctx.list(resource)));
      const now = Date.now(), periodStart = now - 30 * DAY_MS;
      return { period: 'Last 30 days', rows: assets.map(asset => {
        const rentals = bookings.filter(row => row.data.assetId === asset.id && ['dispatched', 'returned'].includes(row.data.status));
        const rentalIds = new Set(rentals.map(row => row.id));
        const occupiedMs = rentals.reduce((total, row) => total + Math.max(0, Math.min(now, Date.parse(row.data.returnedAt ?? new Date(now).toISOString())) - Math.max(periodStart, Date.parse(row.data.dispatchedAt ?? row.data.startAt))), 0);
        const revenue = payments.filter(row => rentalIds.has(row.data.bookingId) && Date.parse(row.data.paidAt) >= periodStart && ['rental', 'rental_refund'].includes(row.data.kind)).reduce((sum, row) => sum + row.data.amount * (row.data.kind === 'rental_refund' ? -1 : 1), 0);
        const cost = maintenance.filter(row => row.data.assetId === asset.id && row.data.status === 'completed' && Date.parse(row.data.endAt) >= periodStart).reduce((sum, row) => sum + row.data.cost, 0);
        return { assetId: asset.id, name: asset.data.name, utilisation: Math.min(100, Math.round(occupiedMs / (30 * DAY_MS) * 100)), rentalCount: rentals.length, revenue, maintenanceCost: cost, contribution: revenue - cost };
      }) };
    },
  },
  async dashboard(ctx) {
    const [assets, bookings, maintenance, payments] = await Promise.all(['assets', 'bookings', 'maintenance', 'payments'].map(resource => ctx.list(resource)));
    const now = Date.now();
    const rented = bookings.filter(row => row.data.status === 'dispatched');
    const unavailable = new Set(rented.map(row => row.data.assetId));
    for (const row of maintenance.filter(row => row.data.status === 'in_progress' || (row.data.status === 'scheduled' && Date.parse(row.data.startAt) <= now && Date.parse(row.data.endAt) > now))) unavailable.add(row.data.assetId);
    for (const row of bookings.filter(row => row.data.status === 'confirmed' && Date.parse(row.data.startAt) <= now && Date.parse(row.data.endAt) > now)) unavailable.add(row.data.assetId);
    const available = assets.filter(row => row.data.status === 'active' && row.data.condition !== 'damaged' && !unavailable.has(row.id));
    const revenue = payments.filter(row => ['rental', 'rental_refund'].includes(row.data.kind)).reduce((sum, row) => sum + row.data.amount * (row.data.kind === 'rental_refund' ? -1 : 1), 0);
    return {
      metrics: [ { label: 'Available now', value: available.length, detail: `${assets.length} assets in your fleet` }, { label: 'Out on rent', value: rented.length, detail: `${rented.filter(row => Date.parse(row.data.endAt) < now).length} overdue returns` }, { label: 'Rental receipts', value: revenue, format: 'money', detail: 'Net of rental refunds; deposits excluded' }, { label: 'Due within 7 days', value: rented.filter(row => Date.parse(row.data.endAt) >= now && Date.parse(row.data.endAt) <= now + 7 * DAY_MS).length, detail: 'Plan inspection and turnaround' } ],
      series: ['enquiry', 'confirmed', 'dispatched', 'returned', 'cancelled'].map(label => ({ label, value: bookings.filter(row => row.data.status === label).length })),
      activity: bookings.filter(row => row.data.status === 'dispatched').sort((a, b) => Date.parse(a.data.endAt) - Date.parse(b.data.endAt)).slice(0, 8),
    };
  },
};
