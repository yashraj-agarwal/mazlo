import test from 'node:test';
import assert from 'node:assert/strict';
import { invoiceTotals,nextRecurringDate,timeAmount,validateDependencies } from './domain.js';

test('time value rounds to the nearest minor unit',()=>{assert.equal(timeAmount(30,1001),501);assert.equal(timeAmount(60,1001),1001);});
test('invoice discounts allocate proportionally before tax',()=>{assert.deepEqual(invoiceTotals([{description:'Design',quantity:2,unitPrice:10000,taxBps:1000},{description:'Build',quantity:1,unitPrice:20000,taxBps:0}],5000),{subtotal:40000,tax:1750,total:36750});});
test('recurrence preserves month end safely',()=>{assert.equal(nextRecurringDate('2026-01-31','monthly'),'2026-02-28');assert.equal(nextRecurringDate('2026-12-28','weekly'),'2027-01-04');});
test('task dependency validation rejects cross-project and cyclic graphs',()=>{const tasks:any[]=[{id:'a',data:{projectId:'p',dependencies:['b']}},{id:'b',data:{projectId:'p',dependencies:[]}}];assert.throws(()=>validateDependencies('b','p',['a'],tasks),/cycle/i);assert.throws(()=>validateDependencies('c','p',['x'],tasks),/same project/i);});
