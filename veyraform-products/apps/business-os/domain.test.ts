import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTotals, movementDeltas, validateOrderTransition } from './domain.js';

const productId = 'b0000000-0000-4000-8000-000000000031';
test('financial totals apply discount before tax in exact minor units', () => {
  assert.deepEqual(calculateTotals([{ productId, quantity: 3, unitPrice: 1999, taxBps: 1800, discountBps: 1000 }]), { subtotal: 5997, discount: 600, tax: 971, total: 6368 });
});
test('financial rounding is per-line half-up, including sub-cent tax and discount', () => {
  assert.deepEqual(calculateTotals([{ productId, quantity: 1, unitPrice: 1, taxBps: 5000, discountBps: 0 }]), { subtotal: 1, discount: 0, tax: 1, total: 2 });
  assert.equal(calculateTotals([{ productId, quantity: 1, unitPrice: 1, taxBps: 5000, discountBps: 10000 }]).total, 0);
});
test('financial operations reject noninteger amounts and excessive totals', () => {
  assert.throws(() => calculateTotals([{ productId, quantity: 1, unitPrice: 1.2, taxBps: 0, discountBps: 0 }]));
  assert.throws(() => calculateTotals([{ productId, quantity: 1000000, unitPrice: 100000000000, taxBps: 0, discountBps: 0 }]), /exceeds/);
});
test('stock transfers preserve total quantity and require different warehouses', () => {
  const delta = movementDeltas('transfer', 7, 'one', 'two');
  assert.deepEqual(delta, [{ warehouseId: 'one', delta: -7 }, { warehouseId: 'two', delta: 7 }]);
  assert.equal(delta.reduce((sum, d) => sum + d.delta, 0), 0);
  assert.throws(() => movementDeltas('transfer', 7, 'one', 'one'), /different/);
});
test('stock changes require positive whole quantities and the correct warehouse direction', () => {
  assert.throws(() => movementDeltas('issue', -3, 'one'));
  assert.throws(() => movementDeltas('issue', 1.5, 'one'));
  assert.throws(() => movementDeltas('receipt', 1, 'one'));
  assert.throws(() => movementDeltas('receipt', 1, 'one', 'two'));
  assert.deepEqual(movementDeltas('adjustment-out', 5, 'one'), [{ warehouseId: 'one', delta: -5 }]);
});
test('orders require confirmation before stock can be posted and completed orders cannot reopen', () => {
  validateOrderTransition(undefined, 'draft', 'received');
  validateOrderTransition('draft', 'confirmed', 'received');
  validateOrderTransition('confirmed', 'received', 'received');
  validateOrderTransition('received', 'received', 'received');
  assert.throws(() => validateOrderTransition(undefined, 'received', 'received'));
  assert.throws(() => validateOrderTransition('draft', 'received', 'received'));
  assert.throws(() => validateOrderTransition('received', 'confirmed', 'received'));
  assert.throws(() => validateOrderTransition('cancelled', 'draft', 'dispatched'));
});
