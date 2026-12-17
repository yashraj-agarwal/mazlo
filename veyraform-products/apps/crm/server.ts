import { z } from 'zod';
import { definition } from './config.js';
import { AppError, type ProductModule, type ServiceContext } from '../../packages/server/contracts.js';
import type { EntityRecord } from '../../packages/shared/types.js';
import { activitySchema, calculateQuote, companySchema, contactSchema, dealSchema, historySchema, leadSchema, quoteSchema, scoreLead, stageSchema, teamSchema, validateQuoteTransition, validateTransition, type PipelineStage } from './domain.js';
import { seed } from './seed.js';

const manager = (ctx: ServiceContext) => {
  if (!['admin', 'manager'].includes(ctx.user.role)) throw new AppError(403, 'Only administrators and managers can change sales configuration.');
};
const writer = (ctx: ServiceContext) => {
  if (!['admin', 'manager', 'member'].includes(ctx.user.role)) throw new AppError(403, 'Your role cannot change sales records.');
};
const checkVersion = (record: EntityRecord, version: number) => {
  if (record.version !== version) throw new AppError(409, 'This record changed. Refresh before trying again.', 'VERSION_CONFLICT');
};
async function uniqueEmail(ctx: ServiceContext, resource: string, email: string, id?: string) {
  if (!email) return;
  const found = await ctx.tx.query('SELECT id FROM records WHERE tenant_id = $1 AND product = $2 AND resource = $3 AND lower(data->>\'email\') = $4 AND id <> $5', [ctx.user.tenantId, 'crm', resource, email.toLowerCase(), id ?? '00000000-0000-0000-0000-000000000000']);
  if (found.rows.length) throw new AppError(409, `A ${resource === 'leads' ? 'lead' : resource === 'contacts' ? 'contact' : 'salesperson'} with this email already exists.`, 'DUPLICATE_EMAIL');
}
async function owner(ctx: ServiceContext, id: string | undefined) {
  if (!id) return;
  const row = await ctx.get('team', id);
  if (row.data.status !== 'active') throw new AppError(422, 'Assign an active salesperson.');
}
async function preventReferences(ctx: ServiceContext, record: EntityRecord, relationships: [string, string][]) {
  for (const [resource, key] of relationships) {
    const rows = await ctx.tx.query('SELECT id FROM records WHERE tenant_id = $1 AND product = $2 AND resource = $3 AND data->>$4 = $5 LIMIT 1', [ctx.user.tenantId, 'crm', resource, key, record.id]);
    if (rows.rows.length) throw new AppError(409, `This ${record.resource} record is linked to ${resource}. Reassign the related records first.`);
  }
}

export const productModule: ProductModule = {
  definition,
  readActions: ['contact-context'],
  resources: {
    stages: {
      schema: stageSchema,
      async beforeSave(ctx, data, previous) {
        manager(ctx);
        const stages = await ctx.list('stages');
        if (stages.some(s => s.id !== previous?.id && (s.data.position === data.position || s.data.name.toLowerCase() === data.name.toLowerCase()))) throw new AppError(409, 'Stage names and order positions must be unique.');
        if (data.outcome === 'won') data.probability = 100;
        if (data.outcome === 'lost') data.probability = 0;
        if (previous && ['position', 'probability', 'outcome'].some(k => data[k] !== previous.data[k])) {
          const used = (await ctx.list('deals')).some(d => d.data.stageId === previous.id);
          if (used) throw new AppError(409, 'Move opportunities out of this stage before changing its order, probability or outcome.');
        }
        return data;
      },
      async beforeDelete(ctx, record) { manager(ctx); await preventReferences(ctx, record, [['deals', 'stageId']]); },
    },
    team: {
      schema: teamSchema,
      async beforeSave(ctx, data, previous) { manager(ctx); await uniqueEmail(ctx, 'team', data.email, previous?.id); return data; },
      async beforeDelete(ctx, record) { manager(ctx); await preventReferences(ctx, record, [['leads', 'ownerId'], ['contacts', 'ownerId'], ['deals', 'ownerId'], ['activities', 'ownerId']]); },
    },
    companies: {
      schema: companySchema,
      async beforeDelete(ctx, record) { await preventReferences(ctx, record, [['contacts', 'companyId'], ['deals', 'companyId']]); },
    },
    contacts: {
      schema: contactSchema,
      async beforeSave(ctx, data, previous) { await uniqueEmail(ctx, 'contacts', data.email, previous?.id); await owner(ctx, data.ownerId); return data; },
      async beforeDelete(ctx, record) { await preventReferences(ctx, record, [['deals', 'contactId'], ['activities', 'contactId'], ['quotations', 'contactId'], ['leads', 'contactId']]); },
    },
    leads: {
      schema: leadSchema,
      async beforeSave(ctx, data, previous) {
        await uniqueEmail(ctx, 'leads', data.email, previous?.id); await owner(ctx, data.ownerId);
        if (data.status === 'converted' && !data.contactId) throw new AppError(422, 'Use Convert lead to create or link a customer before marking this lead converted.');
        if (previous?.data.status === 'converted' && (data.status !== 'converted' || data.contactId !== previous.data.contactId)) throw new AppError(409, 'Converted leads retain their customer relationship.');
        data.score = scoreLead(data); return data;
      },
      async beforeDelete(ctx, record) { await preventReferences(ctx, record, [['deals', 'leadId'], ['activities', 'leadId']]); },
    },
    deals: {
      schema: dealSchema,
      async beforeSave(ctx, data, previous) {
        await owner(ctx, data.ownerId);
        const contact = await ctx.get('contacts', data.contactId);
        if (data.companyId && contact.data.companyId && data.companyId !== contact.data.companyId) throw new AppError(422, 'The opportunity company must match the contact company.');
        const stages = await ctx.list('stages');
        const next = stages.find(s => s.id === data.stageId);
        if (!next) throw new AppError(422, 'Choose an existing pipeline stage.');
        const previousStage = stages.find(s => s.id === previous?.data.stageId);
        const asStage = (record: EntityRecord): PipelineStage => ({id:record.id,data:stageSchema.parse(record.data)});
        validateTransition(previousStage ? asStage(previousStage) : undefined, asStage(next), stages.map(asStage), ctx.user.role, data.lostReason);
        if (!previous && next.data.outcome !== 'open') throw new AppError(422, 'Create opportunities in an open pipeline stage, then record the outcome.');
        if (!previous && ctx.user.role === 'member') {
          const first = stages.filter(s => s.data.outcome === 'open').sort((a, b) => a.data.position - b.data.position)[0];
          if (first && next.id !== first.id) throw new AppError(422, 'New opportunities begin at the first open stage.');
        }
        data.status = next.data.outcome; data.probability = next.data.probability;
        data.closedAt = next.data.outcome === 'open' ? '' : previous && previous.data.status === next.data.outcome ? previous.data.closedAt : new Date().toISOString();
        return data;
      },
      async afterSave(ctx, record, previous) {
        if (previous?.data.stageId === record.data.stageId) return;
        const next = await ctx.get('stages', record.data.stageId);
        const prior = previous?.data.stageId ? await ctx.get('stages', previous.data.stageId) : null;
        await ctx.create('stage-history', { name: `${prior?.data.name ?? 'Created'} → ${next.data.name}`, dealId: record.id, fromStage: prior?.data.name ?? '', toStage: next.data.name, changedBy: ctx.user.name, changedAt: new Date().toISOString() });
        await ctx.audit('crm.deal.stage-changed', 'deals', record.id, { from: prior?.id ?? null, to: next.id, lostReason: record.data.lostReason });
      },
      async beforeDelete(ctx, record) {
        if (record.data.status === 'won') throw new AppError(409, 'Won opportunities are retained for revenue reporting. A manager can reopen them first.');
        await preventReferences(ctx, record, [['activities', 'dealId'], ['quotations', 'dealId']]);
      },
    },
    activities: {
      schema: activitySchema,
      async beforeSave(ctx, data, previous) {
        await owner(ctx, data.ownerId);
        if (!data.leadId && !data.contactId && !data.dealId) throw new AppError(422, 'Link the activity to a lead, contact or opportunity.');
        if (data.dealId && data.contactId) {
          const deal = await ctx.get('deals', data.dealId);
          if (deal.data.contactId !== data.contactId) throw new AppError(422, 'The activity contact must match the opportunity contact.');
        }
        data.completedAt = data.status === 'completed' ? previous?.data.completedAt || new Date().toISOString() : '';
        return data;
      },
    },
    quotations: {
      schema: quoteSchema,
      async beforeSave(ctx, data, previous) {
        validateQuoteTransition(previous?.data.status, data.status);
        if (previous?.data.status === 'approved') throw new AppError(409, 'Approved quotations are locked. Create a new quotation to revise the offer.');
        if (previous?.data.status === 'sent' && data.status !== 'draft' && ['items', 'discount', 'contactId', 'dealId', 'validUntil'].some(k => JSON.stringify(data[k]) !== JSON.stringify(previous.data[k]))) throw new AppError(409, 'Return the quotation to draft before changing its commercial terms.');
        if (data.status === 'approved' && data.validUntil < new Date().toISOString().slice(0, 10)) throw new AppError(422, 'This quotation has expired. Revise and resend it first.');
        if (data.dealId) {
          const deal = await ctx.get('deals', data.dealId);
          if (deal.data.contactId !== data.contactId) throw new AppError(422, 'Quotation customer must match the opportunity contact.');
        }
        const totals = calculateQuote(data.items, data.discount);
        data.subtotal = totals.subtotal; data.tax = totals.tax; data.total = totals.total;
        data.approvedBy = data.status === 'approved' ? ctx.user.name : '';
        data.approvedAt = data.status === 'approved' ? new Date().toISOString() : '';
        return data;
      },
      async beforeDelete(_ctx, record) { if (record.data.status !== 'draft') throw new AppError(409, 'Only draft quotations can be deleted.'); },
    },
    'stage-history': { schema: historySchema, async beforeDelete() { throw new AppError(403, 'Stage history cannot be deleted.'); } },
  },
  async dashboard(ctx) {
    const [leads, deals, stages, activities] = await Promise.all([ctx.list('leads'), ctx.list('deals'), ctx.list('stages'), ctx.list('activities')]);
    const open = deals.filter(d => d.data.status === 'open');
    const won = deals.filter(d => d.data.status === 'won');
    const lost = deals.filter(d => d.data.status === 'lost');
    const total = (rows: EntityRecord[]) => rows.reduce((n, r) => n + Number(r.data.value), 0);
    const due = activities.filter(a => a.data.status === 'scheduled' && Date.parse(a.data.dueAt) <= Date.now() + 7 * 86_400_000);
    return {
      metrics: [
        { label: 'Open pipeline', value: total(open), format: 'money', detail: `${open.length} active opportunities` },
        { label: 'Weighted forecast', value: Math.round(open.reduce((n, d) => n + d.data.value * d.data.probability / 100, 0)), format: 'money', detail: 'Value × configured probability' },
        { label: 'Won revenue', value: total(won), format: 'money', detail: `${won.length} won · ${lost.length} lost` },
        { label: 'Win rate', value: won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) : 0, format: 'percent', detail: 'Won / all closed opportunities' },
        { label: 'Qualified leads', value: leads.filter(l => l.data.status === 'qualified').length, detail: `${leads.length} total leads` },
        { label: 'Due this week', value: due.length, detail: 'Scheduled activities, including overdue' },
      ],
      series: stages.sort((a, b) => a.data.position - b.data.position).map(s => ({ label: s.data.name, value: total(deals.filter(d => d.data.stageId === s.id)) })),
      activity: activities.filter(a => a.data.status === 'scheduled').sort((a, b) => Date.parse(a.data.dueAt) - Date.parse(b.data.dueAt)).slice(0, 8),
    };
  },
  actions: {
    async 'move-deal'(ctx, payload) {
      writer(ctx);
      const input = z.object({ id: z.uuid(), stageId: z.uuid(), version: z.number().int().positive(), lostReason: z.string().max(4000).default('') }).parse(payload);
      const deal = await ctx.get('deals', input.id); checkVersion(deal, input.version);
      return ctx.update('deals', deal.id, { ...deal.data, stageId: input.stageId, lostReason: input.lostReason });
    },
    async 'complete-activity'(ctx, payload) {
      writer(ctx);
      const input = z.object({ id: z.uuid(), version: z.number().int().positive(), notes: z.string().max(4000).optional() }).parse(payload);
      const activity = await ctx.get('activities', input.id); checkVersion(activity, input.version);
      if (activity.data.status !== 'scheduled') throw new AppError(409, 'Only scheduled activities can be completed.');
      return ctx.update('activities', activity.id, { ...activity.data, status: 'completed', notes: input.notes ?? activity.data.notes });
    },
    async 'convert-lead'(ctx, payload) {
      writer(ctx);
      const input = z.object({ id: z.uuid(), version: z.number().int().positive(), dealName: z.string().trim().min(1).max(160), closeDate: z.iso.date() }).parse(payload);
      const lead = await ctx.get('leads', input.id); checkVersion(lead, input.version);
      if (lead.data.status !== 'qualified') throw new AppError(422, 'Qualify the lead before converting it into an opportunity.');
      const stages = (await ctx.list('stages')).filter(s => s.data.outcome === 'open').sort((a, b) => a.data.position - b.data.position);
      if (!stages.length) throw new AppError(422, 'Configure an open pipeline stage first.');
      let contact = lead.data.email ? (await ctx.list('contacts')).find(c => c.data.email.toLowerCase() === lead.data.email.toLowerCase()) : undefined;
      if (!contact) contact = await ctx.create('contacts', { name: lead.data.name, email: lead.data.email, phone: lead.data.phone, ownerId: lead.data.ownerId, tags: lead.data.tags, notes: lead.data.notes });
      const deal = await ctx.create('deals', { name: input.dealName, contactId: contact.id, companyId: contact.data.companyId ?? '', stageId: stages[0].id, value: lead.data.estimatedValue, closeDate: input.closeDate, ownerId: lead.data.ownerId, leadId: lead.id });
      await ctx.update('leads', lead.id, { ...lead.data, status: 'converted', contactId: contact.id });
      await ctx.audit('crm.lead.converted', 'leads', lead.id, { contactId: contact.id, dealId: deal.id });
      return { contact, deal };
    },
    async 'contact-context'(ctx, payload) {
      const { id } = z.object({ id: z.uuid() }).parse(payload);
      const contact = await ctx.get('contacts', id);
      const [deals, activities, quotations] = await Promise.all([ctx.list('deals'), ctx.list('activities'), ctx.list('quotations')]);
      return { contact, company: contact.data.companyId ? await ctx.get('companies', contact.data.companyId) : null, deals: deals.filter(d => d.data.contactId === id), activities: activities.filter(a => a.data.contactId === id || deals.some(d => d.id === a.data.dealId && d.data.contactId === id)), quotations: quotations.filter(q => q.data.contactId === id) };
    },
  },
  seed,
};
