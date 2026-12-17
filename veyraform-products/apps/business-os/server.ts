import { z } from 'zod';
import { isDeepStrictEqual } from 'node:util';
import { AppError, type ProductModule, type ServiceContext, type ResourceHooks } from '../../packages/server/contracts.js';
import type { EntityRecord } from '../../packages/shared/types.js';
import { definition } from './config.js';
import { calculateTotals, lineSchema, money, movementDeltas, validateOrderTransition } from './domain.js';
import { seed } from './seed.js';

const short = z.string().trim().min(1).max(200);
const optionalText = z.string().trim().max(2000).default('');
const notes = z.string().max(10000).default('');
const optionalId = z.preprocess(v => v === '' || v === null ? undefined : v, z.string().uuid().optional());
const date = z.iso.date();
const optionalDate = z.preprocess(v => v === '' || v === null ? undefined : v, date.optional());
const items = z.array(lineSchema).min(1).max(100);
const financialFields = { subtotal: money.optional(), discount: money.optional(), tax: money.optional(), total: money.optional() };
const partySchema = z.object({ name: short, company: optionalText, email: z.union([z.email(), z.literal('')]).default(''), phone: optionalText,
  address: optionalText, taxId: optionalText, paymentTermsDays: z.coerce.number().int().min(0).max(365).default(30), notes });
const productSchema = z.object({ name: short, sku: short, barcode: optionalText, category: optionalText, variant: optionalText,
  unit: z.string().trim().max(40).default('unit'), costPrice: money, sellingPrice: money,
  taxBps: z.coerce.number().int().min(0).max(10000).default(0), reorderPoint: z.coerce.number().int().min(0).max(1000000).default(0),
  status: z.enum(['active', 'archived']).default('active'), notes });
const movementSchema = z.object({ productId: z.string().uuid(), type: z.enum(['receipt', 'issue', 'transfer', 'adjustment-in', 'adjustment-out']),
  quantity: z.coerce.number().int().min(1).max(1000000), fromWarehouseId: optionalId, toWarehouseId: optionalId,
  reason: short, batch: optionalText, notes });
const orderBase = { number: short, warehouseId: z.string().uuid(), expectedDate: optionalDate, items, notes, ...financialFields, costTotal: money.optional() };
const purchaseSchema = z.object({ ...orderBase, supplierId: z.string().uuid(), status: z.enum(['draft', 'confirmed', 'received', 'cancelled']).default('draft') });
const salesSchema = z.object({ ...orderBase, customerId: z.string().uuid(), status: z.enum(['draft', 'confirmed', 'dispatched', 'cancelled']).default('draft') });
const invoiceSchema = z.object({ number: short, type: z.enum(['sales', 'purchase']), customerId: optionalId, supplierId: optionalId,
  status: z.enum(['draft', 'issued', 'void']).default('draft'), issuedDate: date, dueDate: date, items, ...financialFields, notes });

function reject(message: string): never { throw new AppError(409, message, 'BUSINESS_RULE'); }
function domain<T>(fn: () => T): T { try { return fn(); } catch (e) { throw new AppError(422, e instanceof Error ? e.message : 'Invalid operation.'); } }
function requireWriter(ctx: ServiceContext) {
  if (!['admin', 'manager', 'member'].includes(ctx.user.role)) throw new AppError(403, 'Your role cannot change inventory.');
}
function immutable(): never { return reject('Posted ledger entries cannot be changed or deleted. Create a correcting entry instead.'); }
async function lockProduct(ctx: ServiceContext, id: string) {
  await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='business-os' AND resource='products' AND id=$2 FOR UPDATE", [ctx.user.tenantId, id]);
  const record = await ctx.get('products', id);
  if (record.data.status === 'archived') reject('Archived products cannot receive stock movements.');
  return record;
}
async function validateLines(ctx: ServiceContext, lines: z.infer<typeof lineSchema>[]) {
  for (const id of [...new Set(lines.map(l => l.productId))].sort()) {
    const product = await ctx.get('products', id);
    if (product.data.status !== 'active') reject('Order lines must reference active products.');
  }
}
async function ensureUnique(ctx: ServiceContext, resource: string, key: string, value: string, previous?: EntityRecord) {
  const result = await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='business-os' AND resource=$2 AND lower(data->>$3)=lower($4) AND id<>$5", [ctx.user.tenantId, resource, key, value, previous?.id ?? '00000000-0000-0000-0000-000000000000']);
  if (result.rows.length) reject(`A ${resource.replaceAll('-', ' ')} record with that ${key} already exists.`);
}
async function movement(ctx: ServiceContext, data: Record<string, any>, previous?: EntityRecord) {
  requireWriter(ctx);
  if (previous) immutable();
  if (data.type.startsWith('adjustment') && !['admin', 'manager'].includes(ctx.user.role)) throw new AppError(403, 'Only managers and administrators can post stock adjustments.');
  const deltas = domain(() => movementDeltas(data.type, data.quantity, data.fromWarehouseId, data.toWarehouseId));
  await lockProduct(ctx, data.productId);
  for (const { warehouseId } of deltas) await ctx.get('warehouses', warehouseId);
  // Product-level locking serializes every balance for this SKU, including a new warehouse balance.
  for (const { warehouseId, delta } of deltas) {
    await ctx.tx.query('INSERT INTO business_stock_balances (tenant_id, product_id, warehouse_id, quantity) VALUES ($1,$2,$3,0) ON CONFLICT DO NOTHING', [ctx.user.tenantId, data.productId, warehouseId]);
    const updated = await ctx.tx.query('UPDATE business_stock_balances SET quantity=quantity+$4, updated_at=now() WHERE tenant_id=$1 AND product_id=$2 AND warehouse_id=$3 AND quantity+$4>=0 AND quantity+$4<=1000000000 RETURNING quantity', [ctx.user.tenantId, data.productId, warehouseId, delta]);
    if (!updated.rows.length) reject(delta < 0 ? 'Insufficient stock in the selected warehouse.' : 'Warehouse stock exceeds the supported quantity.');
  }
  return data;
}
function orderHooks(purchase: boolean): ResourceHooks {
  const resource = purchase ? 'purchase-orders' : 'sales-orders';
  const completed = purchase ? 'received' : 'dispatched';
  return {
    schema: purchase ? purchaseSchema : salesSchema,
    async beforeSave(ctx, data, previous) {
      requireWriter(ctx);
      domain(() => validateOrderTransition(previous?.data.status, data.status, completed));
      if (previous && previous.data.status !== 'draft') {
        for (const key of ['number', 'warehouseId', 'items', purchase ? 'supplierId' : 'customerId']) {
          if (!isDeepStrictEqual(previous.data[key], data[key])) reject('Confirmed orders cannot change their party, warehouse or line items.');
        }
      }
      await ensureUnique(ctx, resource, 'number', data.number, previous);
      await ctx.get(purchase ? 'suppliers' : 'customers', data[purchase ? 'supplierId' : 'customerId']);
      await ctx.get('warehouses', data.warehouseId);
      await validateLines(ctx, data.items);
      const totals = domain(() => calculateTotals(data.items));
      let costTotal = previous?.data.costTotal ?? 0;
      if (data.status === completed && previous?.data.status !== completed) {
        // Deterministic locking order prevents deadlocks for orders containing the same SKUs.
        const products = new Map<string, EntityRecord>();
        for (const id of [...new Set<string>(data.items.map((item: any) => item.productId))].sort()) products.set(id, await lockProduct(ctx, id));
        costTotal = domain(() => calculateTotals(data.items.map((item: any) => ({ ...item, unitPrice: products.get(item.productId)!.data.costPrice, taxBps: 0, discountBps: 0 }))).total);
        for (const line of data.items) {
          await ctx.create('stock-movements', {
            productId: line.productId, type: purchase ? 'receipt' : 'issue', quantity: line.quantity,
            ...(purchase ? { toWarehouseId: data.warehouseId } : { fromWarehouseId: data.warehouseId }),
            reason: `${purchase ? 'Purchase receipt' : 'Sales dispatch'} · ${data.number}`,
          });
        }
        await ctx.audit(purchase ? 'order.received' : 'order.dispatched', resource, previous!.id, totals);
      }
      return { ...data, ...totals, costTotal };
    },
    async beforeDelete(_ctx, record) { if (record.data.status !== 'draft') reject('Only draft orders can be deleted.'); },
  };
}

export const productModule: ProductModule = {
  definition,
  readActions: ['operations-state'],
  resources: {
    products: { schema: productSchema, async beforeSave(ctx, data, previous) { await ensureUnique(ctx, 'products', 'sku', data.sku, previous); return data; },
      async beforeDelete(ctx, record) {
        const result = await ctx.tx.query('SELECT product_id FROM business_stock_balances WHERE tenant_id=$1 AND product_id=$2 LIMIT 1', [ctx.user.tenantId, record.id]);
        if (result.rows.length) reject('Products with stock history must be archived instead of deleted.');
        const documents = await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='business-os' AND resource IN ('purchase-orders','sales-orders','invoices') AND data->'items' @> $2::jsonb LIMIT 1", [ctx.user.tenantId, JSON.stringify([{productId: record.id}])]);
        if (documents.rows.length) reject('Products used in commercial documents must be archived instead of deleted.');
      } },
    warehouses: { schema: z.object({ name: short, code: short, address: optionalText, notes }),
      async beforeSave(ctx, data, previous) { await ensureUnique(ctx, 'warehouses', 'code', data.code, previous); return data; },
      async beforeDelete(ctx, record) {
        const result = await ctx.tx.query('SELECT warehouse_id FROM business_stock_balances WHERE tenant_id=$1 AND warehouse_id=$2 LIMIT 1', [ctx.user.tenantId, record.id]);
        if (result.rows.length) reject('Warehouses with stock history cannot be deleted.');
      } },
    suppliers: { schema: partySchema }, customers: { schema: partySchema },
    'stock-movements': { schema: movementSchema, beforeSave: movement, async beforeDelete() { immutable(); } },
    'purchase-orders': orderHooks(true), 'sales-orders': orderHooks(false),
    invoices: { schema: invoiceSchema,
      async beforeSave(ctx, data, previous) {
        requireWriter(ctx);
        if (data.dueDate < data.issuedDate) reject('Due date cannot be before the issue date.');
        if (data.type === 'sales') { if (!data.customerId || data.supplierId) reject('Sales invoices require a customer only.'); await ctx.get('customers', data.customerId); }
        else { if (!data.supplierId || data.customerId) reject('Purchase invoices require a supplier only.'); await ctx.get('suppliers', data.supplierId); }
        if (previous && previous.data.status !== 'draft') {
          if (data.status === 'draft' || previous.data.status === 'void' && data.status !== 'void') reject('Issued or void invoices cannot return to draft.');
          if (data.status === 'void' && previous.data.status === 'issued') {
            const payments = await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='business-os' AND resource='payments' AND data->>'invoiceId'=$2 LIMIT 1", [ctx.user.tenantId, previous.id]);
            if (payments.rows.length) reject('Invoices with payments cannot be voided.');
          }
          for (const key of ['number', 'type', 'customerId', 'supplierId', 'items', 'issuedDate', 'dueDate']) {
            if (!isDeepStrictEqual(previous.data[key], data[key])) reject('Issued invoices cannot be changed.');
          }
        }
        if (data.status === 'void' && previous?.data.status !== 'void' && previous?.data.status === 'draft') {
          const payments = await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='business-os' AND resource='payments' AND data->>'invoiceId'=$2 LIMIT 1", [ctx.user.tenantId, previous.id]);
          if (payments.rows.length) reject('Invoices with payments cannot be voided.');
        }
        await ensureUnique(ctx, 'invoices', 'number', data.number, previous);
        await validateLines(ctx, data.items);
        return { ...data, ...domain(() => calculateTotals(data.items)) };
      }, async beforeDelete(_ctx, record) { if (record.data.status !== 'draft') reject('Only draft invoices can be deleted.'); } },
    payments: { schema: z.object({ invoiceId: z.string().uuid(), reference: short, amount: money.refine(v => v > 0, 'Amount must be positive.'), date,
      method: z.enum(['bank', 'cash', 'card', 'other']).default('bank'), notes }),
      async beforeSave(ctx, data, previous) {
        requireWriter(ctx);
        if (previous) immutable();
        await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='business-os' AND resource='invoices' AND id=$2 FOR UPDATE", [ctx.user.tenantId, data.invoiceId]);
        const invoice = await ctx.get('invoices', data.invoiceId);
        if (invoice.data.status !== 'issued') reject('Payments can only be recorded against issued invoices.');
        const result = await ctx.tx.query("SELECT COALESCE(SUM((data->>'amount')::bigint),0)::text AS amount FROM records WHERE tenant_id=$1 AND product='business-os' AND resource='payments' AND data->>'invoiceId'=$2", [ctx.user.tenantId, data.invoiceId]);
        if (BigInt(result.rows[0].amount) + BigInt(data.amount) > BigInt(invoice.data.total)) reject('Payment exceeds the outstanding invoice balance.');
        await ensureUnique(ctx, 'payments', 'reference', data.reference, previous);
        return data;
      }, async beforeDelete() { immutable(); } },
    expenses: { schema: z.object({ description: short, category: short, amount: money.refine(v => v > 0, 'Amount must be positive.'), date, notes }) },
  },
  async dashboard(ctx) {
    const state = await operationsState(ctx);
    return {
      metrics: [
        { label: 'Sales invoiced', value: state.sales, format: 'money', detail: 'Issued invoices · all time' },
        { label: 'Stock value', value: state.stockValue, format: 'money', detail: 'At current catalogue cost' },
        { label: 'To collect', value: state.receivables, format: 'money', detail: 'Issued sales less payments' },
        { label: 'Needs replenishment', value: state.lowStock.length, format: 'number', detail: 'Active SKUs at or below threshold' },
      ],
      series: state.salesByMonth,
      activity: state.movements.slice(0, 8),
    };
  },
  actions: {
    async 'operations-state'(ctx) { return operationsState(ctx); },
    async 'advance-order'(ctx, input) {
      requireWriter(ctx);
      const data = z.object({ id: z.string().uuid(), kind: z.enum(['purchase', 'sales']), version: z.number().int().min(1) }).parse(input);
      const resource = data.kind === 'purchase' ? 'purchase-orders' : 'sales-orders';
      await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='business-os' AND resource=$2 AND id=$3 FOR UPDATE", [ctx.user.tenantId, resource, data.id]);
      const order = await ctx.get(resource, data.id);
      if (order.version !== data.version) reject('This order has changed. Refresh before continuing.');
      const status = order.data.status === 'draft' ? 'confirmed' : order.data.status === 'confirmed' ? data.kind === 'purchase' ? 'received' : 'dispatched' : undefined;
      if (!status) reject('This order has already been completed or cancelled.');
      return ctx.update(resource, order.id, { ...order.data, status });
    },
    async 'inventory-return'(ctx, input) {
      requireWriter(ctx);
      if (!['admin', 'manager'].includes(ctx.user.role)) throw new AppError(403, 'A manager must authorize returns.');
      const data = z.object({ orderId: z.string().uuid(), kind: z.enum(['purchase', 'sales']), productId: z.string().uuid(), quantity: z.number().int().positive().max(1000000), reason: short }).parse(input);
      const resource = data.kind === 'purchase' ? 'purchase-orders' : 'sales-orders';
      await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='business-os' AND resource=$2 AND id=$3 FOR UPDATE", [ctx.user.tenantId, resource, data.orderId]);
      const order = await ctx.get(resource, data.orderId);
      if (order.data.status !== (data.kind === 'purchase' ? 'received' : 'dispatched')) reject('Returns require a completed order.');
      const supplied = order.data.items.filter((x: any) => x.productId === data.productId).reduce((sum: number, x: any) => sum + x.quantity, 0);
      const earlier = await ctx.tx.query("SELECT COALESCE(SUM(quantity),0)::text AS quantity FROM business_order_returns WHERE tenant_id=$1 AND order_id=$2 AND product_id=$3", [ctx.user.tenantId, order.id, data.productId]);
      if (Number(earlier.rows[0].quantity) + data.quantity > supplied) reject('Returned quantity exceeds the unreturned order quantity.');
      const record = await ctx.create('stock-movements', { productId: data.productId, type: data.kind === 'sales' ? 'receipt' : 'issue', quantity: data.quantity,
        ...(data.kind === 'sales' ? { toWarehouseId: order.data.warehouseId } : { fromWarehouseId: order.data.warehouseId }), reason: `Return ${order.data.number}: ${data.reason}` });
      await ctx.tx.query('INSERT INTO business_order_returns (tenant_id,order_id,product_id,movement_id,quantity) VALUES ($1,$2,$3,$4,$5)', [ctx.user.tenantId, order.id, data.productId, record.id, data.quantity]);
      await ctx.audit('order.returned', resource, order.id, { movementId: record.id, quantity: data.quantity });
      return record;
    },
  },
  seed,
};

export async function operationsState(ctx: ServiceContext) {
  const [products, warehouses, purchaseOrders, salesOrders, invoices, payments, expenses, movements] = await Promise.all([
    ctx.list('products'), ctx.list('warehouses'), ctx.list('purchase-orders'), ctx.list('sales-orders'), ctx.list('invoices'), ctx.list('payments'), ctx.list('expenses'), ctx.list('stock-movements'),
  ]);
  const balances = (await ctx.tx.query<{ product_id: string; warehouse_id: string; quantity: string }>('SELECT product_id,warehouse_id,quantity::text FROM business_stock_balances WHERE tenant_id=$1 ORDER BY product_id,warehouse_id', [ctx.user.tenantId])).rows;
  const stock = products.map(product => {
    const data = productSchema.parse(product.data);
    const locations = balances.filter(b => b.product_id === product.id).map(b => ({ warehouseId: b.warehouse_id, warehouse: warehouses.find(w => w.id === b.warehouse_id)?.data.name ?? 'Unknown', quantity: Number(b.quantity) }));
    const quantity = locations.reduce((sum, b) => sum + b.quantity, 0);
    return { id: product.id, ...data, quantity, value: quantity * data.costPrice, locations };
  });
  const issued = invoices.filter(i => i.data.status === 'issued');
  const paid = (id: string) => payments.filter(p => p.data.invoiceId === id).reduce((sum, p) => sum + p.data.amount, 0);
  const outstanding = issued.map(i => ({ ...i, paid: paid(i.id), outstanding: i.data.total - paid(i.id) }));
  const sum = (type: string, field: string) => outstanding.filter(i => i.data.type === type).reduce((s, i) => s + (field === 'outstanding' ? i.outstanding : i.data[field]), 0);
  const monthly = new Map<string, number>();
  for (const inv of issued.filter(i => i.data.type === 'sales')) { const month = inv.data.issuedDate.slice(0, 7); monthly.set(month, (monthly.get(month) ?? 0) + inv.data.total); }
  const expenseTotal = expenses.reduce((s, e) => s + e.data.amount, 0);
  return {
    stock, lowStock: stock.filter(p => p.status === 'active' && p.quantity <= p.reorderPoint), warehouses,
    purchaseOrders, salesOrders, movements: movements.sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()), outstanding,
    sales: sum('sales', 'total'), purchases: sum('purchase', 'total'), receivables: sum('sales', 'outstanding'), payables: sum('purchase', 'outstanding'),
    stockValue: stock.reduce((s, p) => s + p.value, 0), expenseTotal,
    estimatedGrossProfit: salesOrders.filter(o => o.data.status === 'dispatched').reduce((s, o) => s + o.data.subtotal - o.data.discount - (o.data.costTotal ?? 0), 0),
    salesTax: sum('sales', 'tax'), purchaseTax: sum('purchase', 'tax'),
    salesByMonth: [...monthly].sort(([a],[b]) => a.localeCompare(b)).slice(-6).map(([label,value]) => ({ label, value })),
  };
}
