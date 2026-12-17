import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { productModule } from './server.js';
import { createContext } from '../../packages/server/service.js';
import type { ServiceContext, Tx } from '../../packages/server/contracts.js';
import type { UserSession } from '../../packages/shared/types.js';

test('Rental OS reservation, maintenance, dispatch, and return integration', async t => {
  const db = new PGlite({ extensions: { btree_gist } });
  await db.waitReady;
  t.after(() => db.close());
  await db.exec(await readFile(new URL('../../packages/database/migrations/001_core.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('./migrations/001_reservations.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('./migrations/002_unique_references.sql', import.meta.url), 'utf8'));
  const tenantId = randomUUID();
  await db.query("INSERT INTO organizations(id,name) VALUES ($1,'Rental test')", [tenantId]);
  const user: UserSession = { id: randomUUID(), name: 'Rental admin', email: 'admin@example.test', tenantId, role: 'admin' };
  const run = <T,>(fn: (ctx: ServiceContext) => Promise<T>) => db.transaction(async raw => {
    await raw.query("SELECT set_config('app.tenant_id',$1,true)", [tenantId]);
    await raw.query('SET LOCAL ROLE veyraform_tenant');
    const tx: Tx = { query: async <R,>(sql: string, params?: any[]) => {
      const result = await raw.query<R>(sql, params);
      return { rows: result.rows, rowCount: result.affectedRows };
    } };
    return fn(createContext(tx, user, productModule));
  });

  const customer = await run(ctx => ctx.create('customers', { name: 'Test Customer', phone: '1234567890' }));
  const asset = await run(ctx => ctx.create('assets', { name: 'Lift', assetCode: 'LIFT-1', category: 'Access', dailyRate: 10000, depositRequired: 5000 }));
  const now = Date.now();
  const iso = (offset: number) => new Date(now + offset).toISOString();
  const start = iso(-60_000), end = iso(86_340_000);
  let booking = await run(ctx => ctx.create('bookings', { reference: 'R-1', customerId: customer.id, assetId: asset.id, startAt: start, endAt: end, status: 'confirmed' }));

  await t.test('PostgreSQL exclusion prevents overlapping bookings and allows adjacent periods', async () => {
    await assert.rejects(() => run(ctx => ctx.create('bookings', {
      reference: 'R-2', customerId: customer.id, assetId: asset.id,
      startAt: iso(0), endAt: iso(86_400_000), status: 'confirmed',
    })), /already reserved or in maintenance/);
    const adjacent = await run(ctx => ctx.create('bookings', {
      reference: 'R-3', customerId: customer.id, assetId: asset.id,
      startAt: end, endAt: iso(172_740_000), status: 'confirmed',
    }));
    assert.equal(adjacent.data.status, 'confirmed');
  });

  await t.test('maintenance shares the reservation exclusion and cancellation releases downtime', async () => {
    await assert.rejects(() => run(ctx => ctx.create('maintenance', {
      reference: 'M-1', assetId: asset.id, startAt: iso(0), endAt: iso(86_400_000),
      status: 'scheduled', notes: 'Inspection',
    })), /already reserved or in maintenance/);
    // Use a separate asset so the maintenance lifecycle can be tested without altering the booking.
    const secondAsset = await run(ctx => ctx.create('assets', { name: 'Generator', assetCode: 'GEN-2', category: 'Power', dailyRate: 4000 }));
    const service = await run(ctx => ctx.create('maintenance', {
      reference: 'M-2', assetId: secondAsset.id, startAt: iso(0), endAt: iso(86_400_000),
      status: 'scheduled', notes: 'Inspection',
    }));
    await assert.rejects(() => run(ctx => ctx.create('bookings', {
      reference: 'R-4', customerId: customer.id, assetId: secondAsset.id,
      startAt: iso(1), endAt: iso(86_400_001), status: 'confirmed',
    })), /already reserved or in maintenance/);
    await run(ctx => ctx.update('maintenance', service.id, { ...service.data, status: 'cancelled' }));
    const reopened = await run(ctx => ctx.create('bookings', {
      reference: 'R-5', customerId: customer.id, assetId: secondAsset.id,
      startAt: iso(1), endAt: iso(86_400_001), status: 'confirmed',
    }));
    assert.equal(reopened.data.status, 'confirmed');
  });

  await t.test('dispatch requires an inspection before return, then records settlement and condition', async () => {
    await run(ctx => ctx.create('payments', { reference: 'DEP-1', bookingId: booking.id, kind: 'deposit', amount: 5000, method: 'cash', paidAt: new Date().toISOString() }));
    booking = await run(ctx => productModule.actions!.dispatch(ctx, { bookingId: booking.id }));
    assert.equal(booking.data.status, 'dispatched');
    await assert.rejects(() => run(ctx => productModule.actions!.return(ctx, { bookingId: booking.id, condition: 'fair', damageCharge: 2500 })), /document the reason/i);
    booking = await run(ctx => productModule.actions!.return(ctx, {
      bookingId: booking.id, condition: 'fair', damageCharge: 2500,
      notes: 'Scrape on lower panel', checklist: { starts: true },
    }));
    assert.equal(booking.data.status, 'returned');
    assert.equal(booking.data.damageCharge, 2500);
    assert.equal(booking.data.depositApplied, 5000);
    assert.equal((await run(ctx => ctx.get('assets', asset.id))).data.condition, 'fair');
  });
});
