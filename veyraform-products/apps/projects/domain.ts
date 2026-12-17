import { z } from 'zod';
import { AppError } from '../../packages/server/contracts.js';

const text = z.string().trim().min(1).max(180);
const notes = z.string().trim().max(12000).default('');
const id = z.uuid();
const optionalId = z.union([id, z.literal('')]).default('');
const money = z.number().int().min(0).max(1_000_000_000_000);
const date = z.iso.date();
export const clientSchema = z.object({ name: text, contactName: text, email: z.email().transform(s => s.toLowerCase()), phone: z.string().max(40).default(''), address: notes, notes });
export const projectSchema = z.object({ name: text, clientId: id, description: notes, status: z.enum(['planned', 'active', 'on-hold', 'completed', 'cancelled']).default('planned'), startDate: date, endDate: date, budget: money.default(0), hourlyRate: money.default(0), costRate: money.default(0), memberUserIds: z.array(id).max(200).default([]), progress: z.number().optional(), portalEnabled: z.boolean().default(false), notes }).refine(p => p.endDate >= p.startDate, { message: 'End date must be on or after the start date.', path: ['endDate'] });
export const taskSchema = z.object({ name: text, projectId: id, description: notes, status: z.enum(['backlog', 'in-progress', 'review', 'done', 'blocked']).default('backlog'), priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'), assigneeUserId: optionalId, dueDate: date, estimatedMinutes: z.number().int().min(0).max(1_000_000).default(0), dependencies: z.array(id).max(100).default([]), recurrence: z.enum(['none', 'weekly', 'monthly']).default('none'), completedAt: z.string().default(''), clientId: optionalId, originTaskId: optionalId });
export const milestoneSchema = z.object({ name: text, projectId: id, dueDate: date, status: z.enum(['planned', 'in-progress', 'completed']).default('planned'), description: notes, clientVisible: z.boolean().default(false), clientId: optionalId });
export const timeSchema = z.object({ name: text, projectId: id, taskId: optionalId, date, minutes: z.number().int().min(1).max(1440), billable: z.boolean().default(true), hourlyRate: money.optional(), costRate: money.optional(), userId: optionalId, billableAmount: money.optional(), costAmount: money.optional(), clientId: optionalId, timerId: optionalId, invoiceId: optionalId });
export const documentSchema = z.object({ name: text, projectId: id, kind: z.enum(['proposal', 'quotation', 'deliverable', 'brief', 'other']), status: z.enum(['draft', 'review', 'approved', 'changes-requested']).default('draft'), content: notes, clientVisible: z.boolean().default(false), clientId: optionalId });
export const invoiceItemSchema = z.object({ description: text, quantity: z.number().int().min(1).max(10000), unitPrice: money, taxBps: z.number().int().min(0).max(10000).default(0) });
export const invoiceSchema = z.object({ name: text, projectId: id, status: z.enum(['draft', 'issued', 'void']).default('draft'), dueDate: date, items: z.array(invoiceItemSchema).min(1).max(200), discount: money.default(0), subtotal: money.optional(), tax: money.optional(), total: money.optional(), paid: money.optional(), outstanding: money.optional(), clientId: optionalId });
export const paymentSchema = z.object({ name: text, invoiceId: id, amount: money.refine(n => n > 0, 'Payment must be positive.'), date, method: z.enum(['bank-transfer', 'card', 'cash', 'other']), notes, projectId: optionalId, clientId: optionalId });
export const requestSchema = z.object({ name: text, projectId: id, description: z.string().trim().min(1).max(12000), status: z.enum(['new', 'acknowledged', 'in-progress', 'resolved']).default('new'), priority: z.enum(['low', 'normal', 'high']).default('normal'), response: notes, clientId: optionalId, authorId: optionalId });
export const commentSchema = z.object({ name: z.string().trim().min(1).max(4000), projectId: id, taskId: optionalId, authorName: z.string().max(160).default(''), authorId: optionalId, clientId: optionalId });
export const templateSchema = z.object({ name: text, description: notes, tasks: z.array(z.object({ name: text, offsetDays: z.number().int().min(0).max(730), estimatedMinutes: z.number().int().min(0).max(100000).default(0), priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal') })).min(1).max(100) });
export const portalSchema = z.object({ name: text, projectId: id, clientId: id, description: notes, status: z.string(), progress: z.number().min(0).max(100), endDate: date, milestones: z.array(z.object({ id, name: text, dueDate: date, status: z.string(), description: notes })).default([]), deliverables: z.array(z.object({ id, name: text, kind: z.string(), content: notes })).default([]), enabled: z.boolean().default(true) });
export const timerSchema = z.object({ name: text, projectId: id, taskId: optionalId, userId: id, startedAt: z.iso.datetime(), stoppedAt: z.string().default(''), billable: z.boolean().default(true), clientId: optionalId });

export interface DependencyTask { id: string; data: { projectId: string; dependencies?: string[]; status?: string }; }
export function validateDependencies(taskId: string, projectId: string, dependencies: string[], tasks: DependencyTask[]) {
  if (new Set(dependencies).size !== dependencies.length) throw new AppError(422, 'A dependency can only be listed once.');
  if (dependencies.includes(taskId)) throw new AppError(422, 'A task cannot depend on itself.');
  const graph = new Map(tasks.map(t => [t.id, t]));
  for (const dependency of dependencies) {
    const task = graph.get(dependency);
    if (!task || task.data.projectId !== projectId) throw new AppError(422, 'Dependencies must be existing tasks in the same project.');
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const walk = (current: string): void => {
    if (visiting.has(current)) throw new AppError(422, 'These dependencies would create a cycle.');
    if (visited.has(current)) return;
    visiting.add(current);
    for (const next of current === taskId ? dependencies : graph.get(current)?.data.dependencies ?? []) walk(next);
    visiting.delete(current); visited.add(current);
  };
  walk(taskId);
}
export function timeAmount(minutes: number, hourlyRate: number) {
  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440 || !Number.isSafeInteger(hourlyRate) || hourlyRate < 0) throw new AppError(422, 'Invalid duration or hourly rate.');
  const amount = (BigInt(minutes) * BigInt(hourlyRate) + 30n) / 60n;
  if (amount > BigInt(Number.MAX_SAFE_INTEGER)) throw new AppError(422, 'Time entry amount exceeds the supported range.');
  return Number(amount);
}
export function nextRecurringDate(value: string, recurrence: 'weekly' | 'monthly') {
  const d = new Date(`${value}T12:00:00Z`);
  if (recurrence === 'weekly') d.setUTCDate(d.getUTCDate() + 7);
  else { const desired = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); const finalDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(desired, finalDay)); }
  return d.toISOString().slice(0, 10);
}
export function invoiceTotals(items: z.infer<typeof invoiceItemSchema>[], discount = 0) {
  const rows = z.array(invoiceItemSchema).min(1).parse(items);
  money.parse(discount);
  const amounts = rows.map(i => BigInt(i.quantity) * BigInt(i.unitPrice));
  const subtotal = amounts.reduce((a, b) => a + b, 0n);
  if (BigInt(discount) > subtotal) throw new AppError(422, 'Discount exceeds the invoice subtotal.');
  let cumulative = 0n, allocated = 0n, tax = 0n;
  rows.forEach((row, i) => { cumulative += amounts[i]; const next = subtotal ? (BigInt(discount) * cumulative + subtotal / 2n) / subtotal : 0n; tax += ((amounts[i] - (next - allocated)) * BigInt(row.taxBps) + 5000n) / 10000n; allocated = next; });
  const total = subtotal - BigInt(discount) + tax;
  if (subtotal > BigInt(Number.MAX_SAFE_INTEGER) || total > BigInt(Number.MAX_SAFE_INTEGER)) throw new AppError(422, 'Invoice amount exceeds the supported range.');
  return { subtotal: Number(subtotal), tax: Number(tax), total: Number(total) };
}
