import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateQuote, scoreLead, validateQuoteTransition, validateTransition, leadSchema, type PipelineStage } from './domain.js';

test('quotation uses minor units and exact proportional discount allocation', () => {
  const result = calculateQuote([{ description: 'Implementation', quantity: 1, unitPrice: 200000, taxBps: 1800 }, { description: 'Training', quantity: 3, unitPrice: 15000, taxBps: 1800 }], 5000);
  assert.equal(result.subtotal, 245000);
  assert.equal(result.tax, 43200);
  assert.equal(result.total, 283200);
  assert.equal(result.lineTotals.reduce((sum, line) => sum + line.discount, 0), 5000);
});
test('quotation rounds taxes per line and allocates every discounted minor unit', () => {
  const result = calculateQuote([{ description: 'A', quantity: 1, unitPrice: 101, taxBps: 1800 }, { description: 'B', quantity: 1, unitPrice: 103, taxBps: 500 }, { description: 'C', quantity: 1, unitPrice: 107, taxBps: 0 }], 7);
  assert.equal(result.lineTotals.reduce((n, l) => n + l.discount, 0), 7);
  assert.equal(result.total, result.subtotal - 7 + result.tax);
  assert.equal(result.lineTotals.reduce((n, l) => n + l.total, 0), result.total);
});
test('quotation rejects negative, excessive and unsafe amounts', () => {
  assert.throws(() => calculateQuote([{ description: 'A', quantity: 1, unitPrice: 100, taxBps: 0 }], 101), /Discount/);
  assert.throws(() => calculateQuote([{ description: 'A', quantity: -1, unitPrice: 100, taxBps: 0 }]));
  assert.throws(() => calculateQuote([{ description: 'A', quantity: 100000, unitPrice: 1_000_000_000_000, taxBps: 0 }]), /supported amount/);
});
test('free line items do not divide by zero', () => {
  assert.equal(calculateQuote([{ description: 'Complimentary setup', quantity: 1, unitPrice: 0, taxBps: 1800 }]).total, 0);
});
const stage = (id: string, position: number, outcome = 'open'): PipelineStage => ({ id, data: { name: id, position, probability: 20, outcome } });
const stages = [stage('discovery', 0), stage('qualified', 1), stage('proposal', 2), stage('won', 3, 'won'), stage('lost', 4, 'lost')];
test('sales representatives progress one stage, managers can make corrections', () => {
  assert.doesNotThrow(() => validateTransition(stages[0], stages[1], stages, 'member'));
  assert.throws(() => validateTransition(stages[0], stages[2], stages, 'member'), /next sales stage/);
  assert.doesNotThrow(() => validateTransition(stages[0], stages[2], stages, 'manager'));
});
test('closed deals need managers to reopen, losses need meaningful reasons', () => {
  assert.throws(() => validateTransition(stages[3], stages[0], stages, 'member'), /manager/);
  assert.doesNotThrow(() => validateTransition(stages[3], stages[0], stages, 'manager'));
  assert.throws(() => validateTransition(stages[0], stages[4], stages, 'manager', 'no'), /lost reason/);
  assert.doesNotThrow(() => validateTransition(stages[0], stages[4], stages, 'member', 'Budget postponed'));
});
test('quotation state machine requires a draft and sent offer before approval', () => {
  assert.throws(() => validateQuoteTransition(undefined, 'approved'));
  assert.throws(() => validateQuoteTransition('draft', 'approved'));
  assert.doesNotThrow(() => validateQuoteTransition('draft', 'sent'));
  assert.doesNotThrow(() => validateQuoteTransition('sent', 'approved'));
  assert.throws(() => validateQuoteTransition('approved', 'draft'));
});
test('lead scoring is deterministic, bounded, and unqualified leads score zero', () => {
  const input = { email: 'a@example.com', phone: '123', company: 'Company', source: 'referral', status: 'qualified', priority: 'high', estimatedValue: 100 };
  assert.equal(scoreLead(input), 100);
  assert.equal(scoreLead({ ...input, status: 'unqualified' }), 0);
  assert.equal(scoreLead({ source: 'website', status: 'new', priority: 'normal' }), 10);
});
test('lead schema normalizes email and rejects executable custom object structures', () => {
  assert.equal(leadSchema.parse({ name: 'A lead', email: 'HELLO@example.com' }).email, 'hello@example.com');
  assert.throws(() => leadSchema.parse({ name: 'A lead', customFields: { nested: { value: 1 } } }));
});
