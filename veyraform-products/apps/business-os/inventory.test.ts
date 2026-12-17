import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { productModule, operationsState } from './server.js';
import { createContext, deleteRecord } from '../../packages/server/service.js';
import type { ServiceContext, Tx } from '../../packages/server/contracts.js';
import type { UserSession } from '../../packages/shared/types.js';

test('Business OS transaction integration on PostgreSQL: inventory, returns, payments and RLS', async t => {
  const db = new PGlite({ extensions: { btree_gist } });
  await db.waitReady;
  t.after(() => db.close());
  await db.exec(await readFile(new URL('../../packages/database/migrations/001_core.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('./migrations/001_inventory.sql', import.meta.url), 'utf8'));
  const tenantId = randomUUID(), otherTenantId = randomUUID();
  await db.query("INSERT INTO organizations(id,name) VALUES ($1,'Test organisation'),($2,'Other organisation')", [tenantId, otherTenantId]);
  const user: UserSession = { id: randomUUID(), name: 'Test admin', email: 'admin@example.com', tenantId, role: 'admin' };
  const run = async <T,>(fn: (ctx: ServiceContext) => Promise<T>, person = user) => db.transaction(async raw => {
    await raw.query("SELECT set_config('app.tenant_id',$1,true)", [person.tenantId]);
    await raw.query('SET LOCAL ROLE veyraform_tenant');
    const tx: Tx = { query: async <R,>(sql: string, params?: any[]) => { const result = await raw.query<R>(sql, params); return { rows: result.rows, rowCount: result.affectedRows }; } };
    return fn(createContext(tx, person, productModule));
  });
  const warehouse = await run(ctx => ctx.create('warehouses', { name: 'Central', code: 'C' }));
  const second = await run(ctx => ctx.create('warehouses', { name: 'North', code: 'N' }));
  const product = await run(ctx => ctx.create('products', { name: 'Tool', sku: 'TOOL', costPrice: 10000, sellingPrice: 15000, reorderPoint: 5 }));
  const customer = await run(ctx => ctx.create('customers', { name: 'Buyer' }));
  const supplier = await run(ctx => ctx.create('suppliers', { name: 'Supplier' }));
  const quantity = async () => run(async ctx => (await operationsState(ctx)).stock.find(p => p.id === product.id)!.quantity);

  await t.test('receipts persist and insufficient stock rolls back', async () => {
    const receipt = await run(ctx => ctx.create('stock-movements', { productId: product.id, type: 'receipt', quantity: 10, toWarehouseId: warehouse.id, reason: 'Opening' }));
    assert.equal(await quantity(), 10);
    await assert.rejects(() => run(ctx => ctx.create('stock-movements', { productId: product.id, type: 'issue', quantity: 11, fromWarehouseId: warehouse.id, reason: 'Too many' })), /Insufficient stock/);
    assert.equal(await quantity(), 10);
    await assert.rejects(() => run(ctx => ctx.update('stock-movements', receipt.id, { quantity: 20 })), /cannot be changed/);
    await assert.rejects(() => run(ctx => deleteRecord(ctx, productModule, 'stock-movements', receipt.id, receipt.version)), /cannot be changed/);
  });
  await t.test('transfers conserve stock and no warehouse may go negative', async () => {
    await run(ctx => ctx.create('stock-movements', { productId: product.id, type: 'transfer', quantity: 3, fromWarehouseId: warehouse.id, toWarehouseId: second.id, reason: 'Allocation' }));
    assert.equal(await quantity(), 10);
    const state = await run(operationsState);
    const positions = state.stock[0].locations;
    assert.equal(positions.find(p => p.warehouseId === warehouse.id)?.quantity, 7);
    assert.equal(positions.find(p => p.warehouseId === second.id)?.quantity, 3);
    await assert.rejects(() => run(ctx => ctx.create('stock-movements', { productId: product.id, type: 'transfer', quantity: 4, fromWarehouseId: second.id, toWarehouseId: warehouse.id, reason: 'Invalid' })), /Insufficient stock/);
  });
  await t.test('sales dispatch posts once, rejects stale retries, and returns are quantity limited', async () => {
    let order = await run(ctx => ctx.create('sales-orders', { number: 'SO-1', customerId: customer.id, warehouseId: warehouse.id, items: [{ productId: product.id, quantity: 4, unitPrice: 15000, taxBps: 1800 }] }));
    assert.equal(order.data.total, 70800);
    const advance = productModule.actions!['advance-order'];
    order = await run(ctx => advance(ctx, { id: order.id, kind: 'sales', version: order.version }));
    assert.equal(await quantity(), 10);
    const confirmedVersion = order.version;
    order = await run(ctx => advance(ctx, { id: order.id, kind: 'sales', version: order.version }));
    assert.equal(await quantity(), 6);
    await assert.rejects(() => run(ctx => advance(ctx, { id: order.id, kind: 'sales', version: confirmedVersion })), /changed/);
    await run(ctx => ctx.update('sales-orders', order.id, { notes: 'Delivered' }));
    assert.equal(await quantity(), 6);
    await run(ctx => productModule.actions!['inventory-return'](ctx, { orderId: order.id, kind: 'sales', productId: product.id, quantity: 2, reason: 'Unused' }));
    assert.equal(await quantity(), 8);
    await assert.rejects(() => run(ctx => productModule.actions!['inventory-return'](ctx, { orderId: order.id, kind: 'sales', productId: product.id, quantity: 3, reason: 'Excess' })), /exceeds/);
    assert.equal(await quantity(), 8);
  });
  await t.test('purchase receipt increases stock only after confirmation', async () => {
    let order = await run(ctx => ctx.create('purchase-orders', { number: 'PO-1', supplierId: supplier.id, warehouseId: warehouse.id, items: [{ productId: product.id, quantity: 5, unitPrice: 10000 }] }));
    await assert.rejects(() => run(ctx => ctx.update('purchase-orders', order.id, { status: 'received' })), /Cannot change/);
    order = await run(ctx => ctx.update('purchase-orders', order.id, { status: 'confirmed' }));
    await assert.rejects(() => run(ctx => ctx.update('purchase-orders', order.id, { items: [{ productId: product.id, quantity: 99, unitPrice: 10000 }] })), /cannot change/);
    await run(ctx => ctx.update('purchase-orders', order.id, { status: 'received' }));
    assert.equal(await quantity(), 13);
  });
  await t.test('issued invoice payments cannot exceed the balance or be rewritten', async () => {
    const invoice = await run(ctx => ctx.create('invoices', { number: 'INV-1', type: 'sales', customerId: customer.id, status: 'issued', issuedDate: '2026-11-01', dueDate: '2026-11-30', items: [{ productId: product.id, quantity: 1, unitPrice: 10000, taxBps: 1800 }] }));
    const payment = await run(ctx => ctx.create('payments', { invoiceId: invoice.id, reference: 'BANK-1', amount: 5000, date: '2026-11-14' }));
    await assert.rejects(() => run(ctx => ctx.create('payments', { invoiceId: invoice.id, reference: 'BANK-2', amount: 6801, date: '2026-11-14' })), /exceeds/);
    await assert.rejects(() => run(ctx => ctx.update('payments', payment.id, { amount: 6000 })), /cannot be changed/);
    await assert.rejects(() => run(ctx => ctx.update('invoices', invoice.id, { status: 'void' })), /cannot be voided/);
    assert.equal((await run(operationsState)).receivables, 6800);
  });
  await t.test('database RLS hides other tenants and rejects cross-tenant stock rows', async () => {
    assert.equal((await run(ctx => ctx.list('products'), { ...user, tenantId: otherTenantId })).length, 0);
    const rows = await run(ctx => ctx.tx.query('SELECT * FROM business_stock_balances'), { ...user, tenantId: otherTenantId });
    assert.equal(rows.rows.length, 0);
    await assert.rejects(() => run(ctx => ctx.tx.query('INSERT INTO business_stock_balances(tenant_id,product_id,warehouse_id,quantity) VALUES($1,$2,$3,1)', [tenantId, product.id, warehouse.id]), { ...user, tenantId: otherTenantId }));
    await assert.rejects(() => run(ctx => ctx.get('products', product.id), { ...user, tenantId: otherTenantId }), /not found/);
  });
  await t.test('members cannot post adjustments and viewers cannot mutate', async () => {
    await assert.rejects(() => run(ctx => ctx.create('stock-movements', { productId: product.id, type: 'adjustment-in', quantity: 1, toWarehouseId: warehouse.id, reason: 'Count' }), { ...user, role: 'member' }), /Only managers/);
    await assert.rejects(() => run(ctx => ctx.create('products', { name: 'No', sku: 'NO', costPrice: 1, sellingPrice: 1 }), { ...user, role: 'viewer' }));
    assert.ok((await run(operationsState, { ...user, role: 'viewer' })).stock.length);
  });
});
