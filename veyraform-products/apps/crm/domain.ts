import { z } from 'zod';
import { AppError } from '../../packages/server/contracts.js';

const optionalText = z.string().trim().max(4000).default('');
const shortText = z.string().trim().min(1).max(160);
const optionalId = z.union([z.uuid(), z.literal('')]).optional().default('');
const email = z.union([z.email().max(254), z.literal('')]).default('').transform(s => s.toLowerCase());
const money = z.number().int().min(0).max(1_000_000_000_000);
const date = z.iso.date();
const datetime = z.string().refine(v => Number.isFinite(Date.parse(v)), 'Enter a valid date and time.');
const optionalDatetime = z.union([datetime, z.literal('')]).default('');
const tags = z.array(z.string().trim().min(1).max(40)).max(30).default([]);

export const stageSchema = z.object({ name: shortText, position: z.number().int().min(0).max(100), probability: z.number().int().min(0).max(100), outcome: z.enum(['open', 'won', 'lost']).default('open') });
export const teamSchema = z.object({ name: shortText, email: z.email().transform(s => s.toLowerCase()), role: z.enum(['sales-manager', 'sales-representative']).default('sales-representative'), target: money.default(0), status: z.enum(['active', 'inactive']).default('active') });
export const companySchema = z.object({ name: shortText, industry: optionalText, email, phone: z.string().max(40).default(''), website: z.union([z.url().refine(v => /^https?:\/\//.test(v), 'Use an HTTP(S) URL.'), z.literal('')]).default(''), address: optionalText, notes: optionalText });
export const contactSchema = z.object({ name: shortText, email, phone: z.string().max(40).default(''), companyId: optionalId, jobTitle: optionalText, ownerId: optionalId, tags, notes: optionalText });
export const leadSchema = z.object({ name: shortText, email, phone: z.string().max(40).default(''), company: optionalText, source: z.enum(['website', 'referral', 'outbound', 'event', 'partner', 'other']).default('website'), status: z.enum(['new', 'contacted', 'qualified', 'unqualified', 'converted']).default('new'), priority: z.enum(['low', 'normal', 'high']).default('normal'), ownerId: optionalId, followUpAt: optionalDatetime, estimatedValue: money.default(0), tags, customFields: z.record(z.string().max(80), z.union([z.string().max(2000), z.number().finite(), z.boolean(), z.null()])).default({}), notes: optionalText, score: z.number().optional(), contactId: optionalId });
export const dealSchema = z.object({ name: shortText, contactId: z.uuid(), companyId: optionalId, stageId: z.uuid(), value: money, closeDate: date, ownerId: optionalId, lostReason: optionalText, notes: optionalText, leadId: optionalId, status: z.enum(['open', 'won', 'lost']).optional(), probability: z.number().optional(), closedAt: optionalDatetime });
export const activitySchema = z.object({ name: shortText, type: z.enum(['call', 'meeting', 'email', 'task', 'follow-up']), status: z.enum(['scheduled', 'completed', 'cancelled']).default('scheduled'), priority: z.enum(['low', 'normal', 'high']).default('normal'), dueAt: datetime, ownerId: optionalId, leadId: optionalId, contactId: optionalId, dealId: optionalId, notes: optionalText, completedAt: optionalDatetime });
export const lineItemSchema = z.object({ description: shortText, quantity: z.number().int().min(1).max(100_000), unitPrice: money, taxBps: z.number().int().min(0).max(10_000).default(0) });
export const quoteSchema = z.object({ name: shortText, contactId: z.uuid(), dealId: optionalId, status: z.enum(['draft', 'sent', 'approved', 'rejected', 'expired']).default('draft'), validUntil: date, items: z.array(lineItemSchema).min(1).max(200), discount: money.default(0), notes: optionalText, subtotal: z.number().optional(), tax: z.number().optional(), total: z.number().optional(), approvedBy: optionalText, approvedAt: optionalDatetime });
export const historySchema = z.object({ name: shortText, dealId: z.uuid(), fromStage: optionalText, toStage: shortText, changedBy: shortText, changedAt: datetime });

export function scoreLead(lead: { email?: string; phone?: string; company?: string; source?: string; status?: string; priority?: string; estimatedValue?: number }) {
  if (lead.status === 'unqualified') return 0;
  const score = (lead.email ? 15 : 0) + (lead.phone ? 10 : 0) + (lead.company ? 10 : 0) + (lead.source === 'referral' ? 15 : 5) + (lead.priority === 'high' ? 15 : lead.priority === 'normal' ? 5 : 0) + (lead.estimatedValue ? 10 : 0) + (['qualified', 'converted'].includes(lead.status ?? '') ? 25 : lead.status === 'contacted' ? 10 : 0);
  return Math.min(100, score);
}

export type QuoteItem = z.infer<typeof lineItemSchema>;
/** Integer minor units. Proportional discount allocation uses cumulative rounding to preserve the exact discount. */
export function calculateQuote(items: QuoteItem[], discount = 0) {
  const validated = z.array(lineItemSchema).min(1).max(200).parse(items);
  money.parse(discount);
  const lines = validated.map(item => BigInt(item.quantity) * BigInt(item.unitPrice));
  const subtotal = lines.reduce((sum, n) => sum + n, 0n);
  if (BigInt(discount) > subtotal) throw new AppError(422, 'Discount cannot exceed the subtotal.');
  let allocated = 0n;
  let cumulative = 0n;
  let tax = 0n;
  const lineTotals = validated.map((item, i) => {
    cumulative += lines[i];
    const nextAllocation = subtotal ? (BigInt(discount) * cumulative + subtotal / 2n) / subtotal : 0n;
    const lineDiscount = nextAllocation - allocated;
    allocated = nextAllocation;
    const taxable = lines[i] - lineDiscount;
    const lineTax = (taxable * BigInt(item.taxBps) + 5000n) / 10000n;
    tax += lineTax;
    return { subtotal: Number(lines[i]), discount: Number(lineDiscount), tax: Number(lineTax), total: Number(taxable + lineTax) };
  });
  const total = subtotal - BigInt(discount) + tax;
  if (subtotal > BigInt(Number.MAX_SAFE_INTEGER) || total > BigInt(Number.MAX_SAFE_INTEGER)) throw new AppError(422, 'Quotation exceeds the supported amount.');
  return { subtotal: Number(subtotal), discount, tax: Number(tax), total: Number(total), lineTotals };
}

export interface PipelineStage { id: string; data: { name: string; position: number; outcome: string; probability: number }; }
export function validateTransition(previous: PipelineStage | undefined, next: PipelineStage, stages: PipelineStage[], role: string, lostReason = '') {
  if (next.data.outcome === 'lost' && lostReason.trim().length < 5) throw new AppError(422, 'Add a meaningful lost reason (at least 5 characters).');
  if (!previous || previous.id === next.id) return;
  if (previous.data.outcome !== 'open' && !['admin', 'manager'].includes(role)) throw new AppError(403, 'A manager must reopen or change a closed opportunity.');
  if (next.data.outcome === 'lost' || previous.data.outcome !== 'open') return;
  const ordered = stages.filter(s => s.data.outcome !== 'lost').sort((a, b) => a.data.position - b.data.position);
  const from = ordered.findIndex(s => s.id === previous.id);
  const to = ordered.findIndex(s => s.id === next.id);
  if (to > from + 1 && !['admin', 'manager'].includes(role)) throw new AppError(422, 'Progress through the next sales stage, or ask a manager to move this opportunity.');
}

export function validateQuoteTransition(previous: string | undefined, next: string) {
  if (!previous && next !== 'draft') throw new AppError(422, 'New quotations must begin as drafts.');
  if (!previous || previous === next) return;
  const allowed: Record<string, string[]> = { draft: ['sent'], sent: ['approved', 'rejected', 'expired', 'draft'], approved: [], rejected: ['draft'], expired: ['draft'] };
  if (!allowed[previous]?.includes(next)) throw new AppError(422, `Cannot change a ${previous} quotation to ${next}.`);
}
