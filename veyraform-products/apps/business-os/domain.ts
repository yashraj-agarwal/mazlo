import { z } from 'zod';

export const money = z.coerce.number().int().min(0).max(100_000_000_000);
export const lineSchema = z.object({
  productId: z.string().uuid(), quantity: z.coerce.number().int().min(1).max(1_000_000),
  unitPrice: money, taxBps: z.coerce.number().int().min(0).max(10_000).default(0),
  discountBps: z.coerce.number().int().min(0).max(10_000).default(0),
});
export type LineItem = z.infer<typeof lineSchema>;

/** Calculate in integer minor units, rounding each line half-up, without floating-point intermediates. */
export function calculateTotals(items: LineItem[]) {
  let subtotal = 0n, discount = 0n, tax = 0n;
  for (const item of items) {
    const line = lineSchema.parse(item);
    const gross = BigInt(line.quantity) * BigInt(line.unitPrice);
    const deduction = (gross * BigInt(line.discountBps) + 5000n) / 10000n;
    subtotal += gross;
    discount += deduction;
    tax += ((gross - deduction) * BigInt(line.taxBps) + 5000n) / 10000n;
  }
  const total = subtotal - discount + tax;
  if (total > 100_000_000_000n || subtotal > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Order total exceeds the supported amount.');
  return { subtotal: Number(subtotal), discount: Number(discount), tax: Number(tax), total: Number(total) };
}

export function movementDeltas(type: string, quantity: number, from?: string, to?: string): {warehouseId: string; delta: number}[] {
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 1_000_000) throw new Error('Quantity must be a positive whole number up to 1,000,000.');
  if (type === 'transfer') {
    if (!from || !to || from === to) throw new Error('Transfers need two different warehouses.');
    return [{ warehouseId: from, delta: -quantity }, { warehouseId: to, delta: quantity }];
  }
  if (type === 'receipt' || type === 'adjustment-in') {
    if (!to || from) throw new Error('Stock-in requires only a destination warehouse.');
    return [{ warehouseId: to, delta: quantity }];
  }
  if (type === 'issue' || type === 'adjustment-out') {
    if (!from || to) throw new Error('Stock-out requires only a source warehouse.');
    return [{ warehouseId: from, delta: -quantity }];
  }
  throw new Error('Unknown movement type.');
}

export function validateOrderTransition(previous: string | undefined, next: string, completed: string) {
  if (!previous && next !== 'draft') throw new Error('New orders must begin as drafts.');
  if (!previous || previous === next) return;
  const transitions: Record<string, string[]> = { draft: ['confirmed', 'cancelled'], confirmed: [completed, 'cancelled'], [completed]: [], cancelled: [] };
  if (!transitions[previous]?.includes(next)) throw new Error(`Cannot change ${previous} to ${next}.`);
}
