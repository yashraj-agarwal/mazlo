import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, Circle, Clock3, GripVertical, Plus, RefreshCw, Target, TrendingUp, Users } from 'lucide-react';
import type { DashboardData, EntityRecord, UserSession } from '../../packages/shared/types.js';
import './crm.css';

interface Props { api: <T = any>(path: string, init?: RequestInit) => Promise<T>; navigate: (resource: string) => void; session: UserSession; currency: string; }
type Row = EntityRecord;
const json = (value: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(value), headers: { 'Content-Type': 'application/json' } });
const relative = (date: string) => {
  const days = Math.ceil((Date.parse(date) - Date.now()) / 86_400_000);
  return days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days} days`;
};

export function ProductHome({ api, navigate, session, currency }: Props) {
  const [data, setData] = useState<{ dashboard: DashboardData; deals: Row[]; stages: Row[]; contacts: Row[]; activities: Row[]; leads: Row[]; team: Row[] } | null>(null);
  const [tab, setTab] = useState<'pipeline' | 'focus' | 'reports'>('pipeline');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [dragging, setDragging] = useState<string | null>(null);
  const [move, setMove] = useState<{ deal: Row; stage: Row } | null>(null);
  const [lostReason, setLostReason] = useState('');
  const [convert, setConvert] = useState<Row | null>(null);
  const [dealName, setDealName] = useState('');
  const [closeDate, setCloseDate] = useState(new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10));
  const canWrite = ['admin', 'manager', 'member'].includes(session.role);
  const money = useCallback((amount: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount / 100), [currency]);
  const reload = useCallback(async () => {
    setError('');
    try {
      const [dashboard, ...lists] = await Promise.all([api<DashboardData>('/dashboard'), ...['deals', 'stages', 'contacts', 'activities', 'leads', 'team'].map(async resource => {
        const rows: Row[] = []; let page = 1;
        while (true) { const result = await api<{ rows: Row[]; total: number }>(`/${resource}?limit=100&page=${page}`); rows.push(...result.rows); if (rows.length >= result.total || !result.rows.length) break; page++; }
        return rows;
      })]);
      setData({ dashboard: dashboard as DashboardData, deals: lists[0] as Row[], stages: (lists[1] as Row[]).sort((a, b) => a.data.position - b.data.position), contacts: lists[2] as Row[], activities: lists[3] as Row[], leads: lists[4] as Row[], team: lists[5] as Row[] });
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load your sales workspace.'); }
  }, [api]);
  useEffect(() => { void reload(); }, [reload]);
  const perform = async (path: string, payload: unknown, success: string) => {
    setBusy(true); setError(''); setMessage('');
    try { await api(path, json(payload)); setMessage(success); setMove(null); setConvert(null); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : 'The change could not be saved.'); }
    finally { setBusy(false); }
  };
  const owner = (id: string) => data?.team.find(t => t.id === id)?.data.name ?? 'Unassigned';
  const contact = (id: string) => data?.contacts.find(c => c.id === id)?.data.name ?? 'Customer';
  const deals = useMemo(() => data?.deals.filter(d => !ownerId || d.data.ownerId === ownerId) ?? [], [data, ownerId]);
  const openStages = data?.stages.filter(s => s.data.outcome === 'open') ?? [];
  const openValue = deals.filter(d => d.data.status === 'open').reduce((n, d) => n + d.data.value, 0);
  const due = data?.activities.filter(a => a.data.status === 'scheduled' && (!ownerId || a.data.ownerId === ownerId)).sort((a, b) => Date.parse(a.data.dueAt) - Date.parse(b.data.dueAt)) ?? [];
  const startMove = (deal: Row, stage: Row) => { if (!canWrite || deal.data.stageId === stage.id) return; setLostReason(deal.data.lostReason || ''); setMove({ deal, stage }); };
  const reports = useMemo(() => {
    if (!data) return [];
    return data.team.map(t => {
      const owned = data.deals.filter(d => d.data.ownerId === t.id);
      const won = owned.filter(d => d.data.status === 'won');
      const closed = owned.filter(d => d.data.status !== 'open');
      return { name: t.data.name, open: owned.filter(d => d.data.status === 'open').reduce((n, d) => n + d.data.value, 0), won: won.reduce((n, d) => n + d.data.value, 0), rate: closed.length ? Math.round(won.length / closed.length * 100) : 0, count: owned.length };
    });
  }, [data]);

  return <div className="crm-workspace">
    <div className="crm-heading"><div><div className="crm-eyebrow">RELATIONSHIPS, IN MOTION</div><h1 className="page-title">Sales workspace</h1><p className="muted">A clear view of your pipeline. A useful next step for every conversation.</p></div><button className="button primary" onClick={() => navigate('leads')}><Plus size={16} /> Capture a lead</button></div>
    {error && <div className="error" role="alert">{error}<button className="button subtle" onClick={() => void reload()}>Retry</button></div>}
    {message && <div className="crm-success" role="status"><Check size={16} />{message}</div>}
    {!data ? <div className="panel crm-loading" aria-busy="true"><RefreshCw size={20} /><p>Loading your sales workspace…</p></div> : <>
      <div className="crm-metrics">{data.dashboard.metrics.slice(0, 4).map((m, i) => <section key={m.label}><div className="crm-metric-label">{m.label}{i === 0 ? <TrendingUp size={15} /> : i === 1 ? <Target size={15} /> : i === 2 ? <Check size={15} /> : <ArrowUpRight size={15} />}</div><strong>{m.format === 'money' ? money(Number(m.value)) : `${m.value}${m.format === 'percent' ? '%' : ''}`}</strong><small>{m.detail}</small></section>)}</div>
      <div className="crm-navigation"><div role="tablist" aria-label="Sales views">{(['pipeline', 'focus', 'reports'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t === 'pipeline' ? 'Pipeline' : t === 'focus' ? 'Today & next' : 'Performance'}</button>)}</div><div className="crm-controls"><label className="sr-only" htmlFor="crm-owner">Salesperson</label><select id="crm-owner" className="input" value={ownerId} onChange={e => setOwnerId(e.target.value)}><option value="">All salespeople</option>{data.team.map(t => <option key={t.id} value={t.id}>{t.data.name}</option>)}</select><button className="button subtle" aria-label="Refresh sales workspace" onClick={() => void reload()}><RefreshCw size={16} /></button></div></div>
      {tab === 'pipeline' && <>
        <div className="crm-section-heading"><div><h2>Opportunity pipeline</h2><span className="muted">{deals.filter(d => d.data.status === 'open').length} open opportunities · {money(openValue)}</span></div><button className="button subtle" onClick={() => navigate('deals')}>View all opportunities <ArrowRight size={15} /></button></div>
        {openStages.length === 0 ? <div className="empty"><Target /><h3>Define your sales process</h3><p>Add your first pipeline stage, then start creating opportunities.</p><button className="button primary" onClick={() => navigate('stages')}>Configure pipeline</button></div> : <div className="crm-board">{openStages.map(stage => {
          const stageDeals = deals.filter(d => d.data.stageId === stage.id);
          return <section className="crm-column" key={stage.id} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const deal = deals.find(d => d.id === dragging); if (deal) startMove(deal, stage); setDragging(null); }} aria-label={`${stage.data.name} opportunities`}>
            <header><div><span className="crm-stage-dot" /><h3>{stage.data.name}</h3><span className="crm-count">{stageDeals.length}</span></div><strong>{money(stageDeals.reduce((n, d) => n + d.data.value, 0))}</strong><small>{stage.data.probability}% probability</small></header>
            <div className="crm-column-cards">{stageDeals.map(deal => <article className={`crm-deal ${dragging === deal.id ? 'dragging' : ''}`} key={deal.id} draggable={canWrite} onDragStart={() => setDragging(deal.id)} onDragEnd={() => setDragging(null)}>
              <div className="crm-deal-top"><span>{contact(deal.data.contactId)}</span>{canWrite && <GripVertical size={14} aria-hidden="true" />}</div><h4>{deal.data.name}</h4><strong className="crm-deal-value">{money(deal.data.value)}</strong>
              <div className="crm-deal-footer"><span className={Date.parse(deal.data.closeDate) < Date.now() ? 'crm-overdue' : ''}><CalendarDays size={12} />{new Date(`${deal.data.closeDate}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><span className="crm-avatar" title={owner(deal.data.ownerId)}>{owner(deal.data.ownerId).split(' ').map((n: string) => n[0]).slice(0, 2).join('')}</span></div>
              {canWrite && <label className="crm-move-select"><span>Move to</span><select aria-label={`Move ${deal.data.name} to stage`} value={deal.data.stageId} onChange={e => { const next = data.stages.find(s => s.id === e.target.value); if (next) startMove(deal, next); }}>{data.stages.map(s => <option key={s.id} value={s.id}>{s.data.name}</option>)}</select><ChevronDown size={12} /></label>}
            </article>)}{stageDeals.length === 0 && <div className="crm-column-empty">No opportunities here yet</div>}</div>
          </section>;
        })}</div>}
        <div className="crm-bottom-grid"><section className="panel"><div className="crm-section-heading"><h2>Next conversations</h2><button className="button subtle" onClick={() => setTab('focus')}>View agenda <ArrowRight size={14} /></button></div>{due.slice(0, 3).map(a => <div className="crm-agenda-row" key={a.id}><span className="crm-agenda-icon"><Clock3 size={16} /></span><div><strong>{a.data.name}</strong><small>{owner(a.data.ownerId)} · {a.data.type}</small></div><span className={Date.parse(a.data.dueAt) < Date.now() ? 'crm-overdue' : 'muted'}>{relative(a.data.dueAt)}</span></div>)}{!due.length && <p className="muted">No scheduled follow-ups. Add an activity to keep a relationship moving.</p>}</section><section className="panel crm-lead-prompt"><Users size={22} /><h2>{data.leads.filter(l => l.data.status === 'qualified').length} leads ready for the next step</h2><p className="muted">Qualified interest becomes a connected customer and opportunity, with its original context intact.</p><button className="button subtle" onClick={() => setTab('focus')}>Review qualified leads <ArrowRight size={15} /></button></section></div>
      </>}
      {tab === 'focus' && <div className="crm-focus-grid"><section className="panel"><div className="crm-section-heading"><div><h2>Follow-through</h2><p className="muted">Your scheduled calls, meetings and next actions.</p></div><button className="button subtle" onClick={() => navigate('activities')}><Plus size={15} /> Activity</button></div>{due.length ? due.map(a => <div className="crm-agenda-row" key={a.id}><button className="crm-complete" disabled={busy || !canWrite} aria-label={`Complete ${a.data.name}`} onClick={() => void perform('/actions/complete-activity', { id: a.id, version: a.version }, 'Activity completed.')}><Circle size={20} /></button><div><strong>{a.data.name}</strong><small>{owner(a.data.ownerId)} · {a.data.type} · {new Date(a.data.dueAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small>{a.data.notes && <p className="muted">{a.data.notes}</p>}</div><span className={Date.parse(a.data.dueAt) < Date.now() ? 'crm-overdue' : 'badge'}>{relative(a.data.dueAt)}</span></div>) : <div className="empty"><Check size={24} /><h3>All clear</h3><p>No scheduled activities for this selection.</p></div>}</section><section className="panel"><div className="crm-section-heading"><div><h2>Qualified leads</h2><p className="muted">Create the next opportunity without re-entering customer details.</p></div></div>{data.leads.filter(l => l.data.status === 'qualified' && (!ownerId || l.data.ownerId === ownerId)).map(lead => <div className="crm-qualified" key={lead.id}><div><strong>{lead.data.name}</strong><small>{lead.data.company || lead.data.email}</small><span className="badge">Score {lead.data.score}</span></div><div><strong>{money(lead.data.estimatedValue)}</strong>{canWrite && <button className="button subtle" onClick={() => { setConvert(lead); setDealName(`${lead.data.company || lead.data.name} · New opportunity`); }}>Convert <ArrowRight size={14} /></button>}</div></div>)}{!data.leads.some(l => l.data.status === 'qualified' && (!ownerId || l.data.ownerId === ownerId)) && <div className="empty">Qualified leads will appear here.</div>}</section></div>}
      {tab === 'reports' && <>
        <div className="crm-report-grid"><section className="panel"><div className="crm-section-heading"><h2>Lead sources</h2><span className="muted">{data.leads.length} stored leads</span></div>{['website', 'referral', 'outbound', 'event', 'partner', 'other'].map(source => { const count = data.leads.filter(l => l.data.source === source).length; return <div className="crm-source" key={source}><span>{source}</span><div><i style={{ width: `${data.leads.length ? count / data.leads.length * 100 : 0}%` }} /></div><strong>{count}</strong></div>; })}<p className="crm-report-note">Counts reflect all stored leads. This is a source distribution, not attribution of won revenue.</p></section><section className="panel"><h2>Conversion & outcomes</h2><div className="crm-outcome"><span>Lead → customer</span><strong>{data.leads.length ? Math.round(data.leads.filter(l => l.data.status === 'converted').length / data.leads.length * 100) : 0}%</strong></div><div className="crm-outcome"><span>Won opportunities</span><strong>{data.deals.filter(d => d.data.status === 'won').length}</strong></div><div className="crm-outcome"><span>Lost opportunities</span><strong>{data.deals.filter(d => d.data.status === 'lost').length}</strong></div><div className="crm-outcome"><span>Completed activities</span><strong>{data.activities.filter(a => a.data.status === 'completed').length}</strong></div><p className="crm-report-note">All-time results from persisted records. No inferred or fabricated trends.</p></section></div>
        <section className="panel"><div className="crm-section-heading"><h2>Salesperson performance</h2><span className="muted">All-time</span></div><div className="table-wrap"><table className="crm-performance"><thead><tr><th>Salesperson</th><th>Opportunities</th><th>Open pipeline</th><th>Won value</th><th>Win rate</th></tr></thead><tbody>{reports.map(r => <tr key={r.name}><td>{r.name}</td><td>{r.count}</td><td>{money(r.open)}</td><td>{money(r.won)}</td><td>{r.rate}%</td></tr>)}</tbody></table></div></section>
      </>}
    </>}
    {move && <div className="crm-modal-overlay"><section className="crm-modal" role="dialog" aria-modal="true" aria-labelledby="move-title"><h2 id="move-title">Move to {move.stage.data.name}</h2><p className="muted">{move.deal.data.name}</p>{move.stage.data.outcome === 'lost' && <label className="field">Why was this opportunity lost?<textarea className="input" value={lostReason} onChange={e => setLostReason(e.target.value)} autoFocus minLength={5} /></label>}<p className="muted">The transition will be saved to the opportunity’s stage history.</p>{error && <p className="error" role="alert">{error}</p>}<div className="crm-modal-actions"><button className="button subtle" disabled={busy} onClick={() => setMove(null)}>Cancel</button><button className="button primary" disabled={busy || (move.stage.data.outcome === 'lost' && lostReason.trim().length < 5)} onClick={() => void perform('/actions/move-deal', { id: move.deal.id, stageId: move.stage.id, version: move.deal.version, lostReason }, 'Opportunity moved. Stage history updated.')}>{busy ? 'Saving…' : 'Confirm move'}</button></div></section></div>}
    {convert && <div className="crm-modal-overlay"><form className="crm-modal" role="dialog" aria-modal="true" aria-labelledby="convert-title" onSubmit={e => { e.preventDefault(); void perform('/actions/convert-lead', { id: convert.id, version: convert.version, dealName, closeDate }, 'Lead converted. Customer and opportunity are connected.'); }}><h2 id="convert-title">Convert {convert.data.name}</h2><p className="muted">Creates an opportunity and links an existing customer by email, or creates a new customer record.</p><label className="field">Opportunity name<input className="input" required maxLength={160} value={dealName} onChange={e => setDealName(e.target.value)} autoFocus /></label><label className="field">Expected closing date<input className="input" type="date" required value={closeDate} onChange={e => setCloseDate(e.target.value)} /></label>{error && <p className="error" role="alert">{error}</p>}<div className="crm-modal-actions"><button type="button" className="button subtle" disabled={busy} onClick={() => setConvert(null)}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Converting…' : 'Create opportunity'}</button></div></form></div>}
  </div>;
}
