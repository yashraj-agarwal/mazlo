import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, CircleCheck, LoaderCircle, Plus, RotateCcw, Search, Truck, Wrench, X } from 'lucide-react';
import type { DashboardData, EntityRecord, UserSession } from '../../packages/shared/types.js';
import './rental.css';

type Api = <T = any>(path: string, init?: RequestInit) => Promise<T>;
type Props = { api: Api; navigate: (resource: string) => void; session: UserSession; currency: string };
type Collections = { assets: EntityRecord[]; bookings: EntityRecord[]; maintenance: EntityRecord[]; customers: EntityRecord[] };
const shortDate = (value: string) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(value));
const DAY = 86400000;
const request = (data: unknown) => ({ method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } });

export function ProductHome({ api, navigate, session, currency }: Props) {
  const [data, setData] = useState<Collections | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'availability' | 'returns' | 'performance'>('availability');
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<EntityRecord | null>(null);
  const [report, setReport] = useState<any>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [condition, setCondition] = useState('good');
  const [damage, setDamage] = useState('0');
  const [notes, setNotes] = useState('');
  const [checked, setChecked] = useState(false);
  const [returning, setReturning] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const canWrite = ['admin', 'manager', 'member'].includes(session.role);
  const money = (value: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'INR', maximumFractionDigits: 0 }).format(value / 100);

  async function reload() {
    setError('');
    try {
      const [metrics, ...collections] = await Promise.all([api<DashboardData>('/dashboard'), ...['assets', 'bookings', 'maintenance', 'customers'].map(resource => api<{ rows: EntityRecord[]; total: number }>(`/${resource}?limit=100&sort=created_at&direction=asc`))]);
      setDashboard(metrics as DashboardData);
      const [assets, bookings, maintenance, customers] = collections as { rows: EntityRecord[]; total: number }[];
      setData({ assets: assets.rows, bookings: bookings.rows, maintenance: maintenance.rows, customers: customers.rows });
      if ([assets, bookings, maintenance, customers].some(collection => collection.total > 100)) setNotice('The operating desk shows the first 100 records in each collection. Use the full record lists to search the complete dataset.');
    } catch (reason: any) { setError(reason.message || 'Unable to load the operating desk.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void reload(); }, [api]);
  useEffect(() => { if (selected) dialog.current?.showModal(); else dialog.current?.close(); }, [selected]);
  useEffect(() => { if (tab === 'performance') api('/actions/report', request({})).then(setReport).catch(reason => setError(reason.message)); }, [tab, api]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() + offset * 7 + i); return day; }), [offset]);
  const assets = data?.assets.filter(asset => [asset.data.name, asset.data.assetCode, asset.data.category].some(value => String(value).toLowerCase().includes(query.toLowerCase()))) ?? [];
  const label = (resource: 'assets' | 'customers', id: string) => data?.[resource].find(row => row.id === id)?.data.name ?? 'Record unavailable';
  const returns = data?.bookings.filter(booking => booking.data.status === 'dispatched').sort((a, b) => Date.parse(a.data.endAt) - Date.parse(b.data.endAt)) ?? [];
  const nextDispatch = data?.bookings.filter(booking => booking.data.status === 'confirmed').sort((a, b) => Date.parse(a.data.startAt) - Date.parse(b.data.startAt)).slice(0, 5) ?? [];

  async function dispatch(booking: EntityRecord) {
    setPending(true); setError('');
    try { await api('/actions/dispatch', request({ bookingId: booking.id })); setSelected(null); setNotice(`${booking.data.reference} dispatched. The asset is now out on rent.`); await reload(); }
    catch (reason: any) { setError(reason.message); }
    finally { setPending(false); }
  }
  async function completeReturn(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !checked) return;
    setPending(true); setError('');
    try {
      await api('/actions/return', request({ bookingId: selected.id, condition, damageCharge: Math.round(Number(damage) * 100), notes, checklist: { 'Identity and asset number checked': true, 'Accessories and condition checked': true } }));
      setNotice(`${selected.data.reference} returned. Inspection and deposit settlement are recorded.`);
      setSelected(null); setReturning(false); await reload();
    } catch (reason: any) { setError(reason.message); }
    finally { setPending(false); }
  }

  if (loading) return <div className="rental-loading" aria-live="polite"><LoaderCircle size={22} className="rental-spin" /><span>Loading your operating desk…</span></div>;
  if (!data) return <div className="panel empty"><p className="error">{error}</p><button className="button" onClick={reload}>Try again</button></div>;

  return <div className="rental-home">
    <header className="rental-heading"><div><p className="rental-eyebrow">FLEET OPERATIONS</p><h1 className="page-title">Ready for what’s next.</h1><p className="muted">Your fleet, reservations and turnaround — in one place.</p></div><button className="button primary" onClick={() => navigate('bookings')}><Plus size={16} />Manage reservations</button></header>
    {error && <div className="error rental-alert" role="alert">{error}<button aria-label="Dismiss error" className="button subtle" onClick={() => setError('')}><X size={15}/></button></div>}
    {notice && <div className="rental-notice" role="status"><CircleCheck size={16}/><span>{notice}</span><button aria-label="Dismiss notice" className="button subtle" onClick={() => setNotice('')}><X size={15}/></button></div>}
    <div className="metric-grid rental-metrics">{dashboard?.metrics.map(metric => <div className="metric" key={metric.label}><span className="muted">{metric.label}</span><strong>{metric.format === 'money' ? money(Number(metric.value)) : metric.value}</strong><small className="muted">{metric.detail}</small></div>)}</div>
    <div className="rental-tabs" role="tablist" aria-label="Operating desk views">{[['availability', 'Availability'], ['returns', 'Returns & inspections'], ['performance', 'Asset performance']].map(([value, title]) => <button key={value} role="tab" aria-selected={tab === value} className={tab === value ? 'active' : ''} onClick={() => { setError(''); setTab(value as typeof tab); }}>{title}{value === 'returns' && returns.length > 0 && <span>{returns.length}</span>}</button>)}</div>

    {tab === 'availability' && <>
      <section className="panel rental-schedule" aria-label="Asset availability calendar">
        <div className="toolbar rental-schedule-toolbar"><div><h2>Fleet availability</h2><p className="muted">{shortDate(days[0].toISOString())} – {shortDate(days[6].toISOString())}</p></div><div className="rental-toolbar-actions"><label className="rental-search"><Search size={16}/><input aria-label="Search fleet" placeholder="Search fleet…" value={query} onChange={event => setQuery(event.target.value)}/></label><button className="button subtle" aria-label="Previous week" onClick={() => setOffset(value => value - 1)}><ChevronLeft size={16}/></button><button className="button subtle" onClick={() => setOffset(0)}>Today</button><button className="button subtle" aria-label="Next week" onClick={() => setOffset(value => value + 1)}><ChevronRight size={16}/></button></div></div>
        <div className="rental-schedule-scroll"><table className="rental-calendar"><thead><tr><th scope="col">Asset / daily rate</th>{days.map(day => <th key={day.toISOString()} scope="col" className={day.toDateString() === new Date().toDateString() ? 'today' : ''}><span>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span><strong>{day.getDate()}</strong></th>)}</tr></thead><tbody>{assets.map(asset => <tr key={asset.id}><th scope="row"><div className="rental-asset"><span className="rental-asset-icon">{asset.data.category === 'Vehicles' ? <Truck size={19}/> : <Wrench size={19}/>}</span><div><strong>{asset.data.name}</strong><small>{asset.data.assetCode} <span>·</span> {money(asset.data.dailyRate)} / day</small></div></div></th>{days.map(day => {
          const dayEnd = new Date(day); dayEnd.setDate(dayEnd.getDate() + 1);
          const booking = data.bookings.find(row => row.data.assetId === asset.id && ['confirmed', 'dispatched'].includes(row.data.status) && Date.parse(row.data.startAt) < dayEnd.getTime() && Date.parse(row.data.endAt) > day.getTime());
          const service = data.maintenance.find(row => row.data.assetId === asset.id && ['scheduled', 'in_progress'].includes(row.data.status) && Date.parse(row.data.startAt) < dayEnd.getTime() && Date.parse(row.data.endAt) > day.getTime());
          return <td key={day.toISOString()} className={day.toDateString() === new Date().toDateString() ? 'today' : ''}>{booking ? <button className={`rental-slot ${booking.data.status}`} onClick={() => { setSelected(booking); setReturning(false); }} title={`${booking.data.reference} · ${label('customers', booking.data.customerId)}`}><span>{booking.data.reference}</span><small>{booking.data.status === 'dispatched' ? 'On rent' : 'Reserved'}</small></button> : service ? <button className="rental-slot maintenance" onClick={() => navigate('maintenance')} title={service.data.notes}><Wrench size={12}/><span>Service</span></button> : asset.data.condition === 'damaged' || asset.data.status === 'retired' ? <span className="rental-unavailable">Unavailable</span> : <span className="rental-free" aria-label={`${asset.data.name} has no reservation on ${day.toLocaleDateString()}`}>—</span>}</td>;
        })}</tr>)}</tbody></table>{assets.length === 0 && <div className="empty">No assets match your search.</div>}</div>
        <footer className="rental-legend"><span><i className="reserved"/>Reserved</span><span><i className="on-rent"/>On rent</span><span><i className="service"/>Maintenance</span><small className="muted">Daily view · availability is verified again when saving</small></footer>
      </section>
      <div className="rental-lower-grid"><section className="panel rental-dispatch"><div className="rental-section-head"><div><p className="rental-eyebrow">UP NEXT</p><h2>Upcoming dispatches</h2></div><button className="button subtle" onClick={() => navigate('bookings')}>All reservations<ArrowRight size={14}/></button></div>{nextDispatch.length ? nextDispatch.map(booking => <button key={booking.id} className="rental-dispatch-row" onClick={() => { setSelected(booking); setReturning(false); }}><span className="rental-date-tile"><small>{new Date(booking.data.startAt).toLocaleDateString(undefined, { month: 'short' })}</small><strong>{new Date(booking.data.startAt).getDate()}</strong></span><span className="rental-dispatch-name"><strong>{label('assets', booking.data.assetId)}</strong><small>{label('customers', booking.data.customerId)} · {booking.data.reference}</small></span><span className="badge">Confirmed</span><ArrowRight size={15}/></button>) : <div className="empty">No confirmed reservations awaiting dispatch.</div>}</section><section className="panel rental-attention"><p className="rental-eyebrow">ASSET CARE</p><h2>Keep your fleet ready.</h2><p className="muted">{data.maintenance.filter(row => ['scheduled', 'in_progress'].includes(row.data.status)).length} open service jobs. Scheduled downtime automatically blocks new reservations.</p><div className="rental-care-stat"><Wrench size={24}/><span><strong>{data.assets.filter(row => row.data.condition === 'damaged').length}</strong><small className="muted">assets need attention</small></span></div><button className="button" onClick={() => navigate('maintenance')}>Open maintenance<ArrowRight size={15}/></button></section></div>
    </>}

    {tab === 'returns' && <section className="panel rental-returns"><div className="rental-section-head"><div><h2>Return queue</h2><p className="muted">Inspect the asset, record damage and calculate the deposit settlement.</p></div><RotateCcw size={22}/></div>{returns.length ? <div className="table-wrap"><table><thead><tr><th>Reservation</th><th>Asset</th><th>Customer</th><th>Return due</th><th>Deposit</th><th>Action</th></tr></thead><tbody>{returns.map(booking => <tr key={booking.id}><td>{booking.data.reference}</td><td>{label('assets', booking.data.assetId)}</td><td>{label('customers', booking.data.customerId)}</td><td><span className={Date.parse(booking.data.endAt) < Date.now() ? 'rental-overdue' : ''}>{shortDate(booking.data.endAt)}{Date.parse(booking.data.endAt) < Date.now() && ' · Overdue'}</span></td><td>{money(booking.data.depositPaid ?? 0)}</td><td><button className="button" onClick={() => { setSelected(booking); setReturning(true); setCondition('good'); setDamage('0'); setNotes(''); setChecked(false); }}>{canWrite ? 'Inspect & return' : 'View rental'}</button></td></tr>)}</tbody></table></div> : <div className="empty rental-empty"><CircleCheck size={32}/><h3>No assets awaiting return</h3><p>Dispatched rentals appear here until their inspection is complete.</p><button className="button" onClick={() => setTab('availability')}>View availability</button></div>}</section>}

    {tab === 'performance' && <section className="panel rental-performance"><div className="rental-section-head"><div><h2>Asset performance</h2><p className="muted">Last 30 days · utilisation uses actual dispatch and return times.</p></div><CalendarDays size={22}/></div>{report ? <div className="table-wrap"><table><thead><tr><th>Asset</th><th>Utilisation</th><th>Rental receipts</th><th>Maintenance</th><th>Cash contribution</th></tr></thead><tbody>{report.rows.map((row: any) => <tr key={row.assetId}><td><strong>{row.name}</strong></td><td><div className="rental-utilisation"><span><i style={{ width: `${row.utilisation}%` }}/></span><small>{row.utilisation}%</small></div></td><td>{money(row.revenue)}</td><td>{money(row.maintenanceCost)}</td><td>{money(row.contribution)}</td></tr>)}</tbody></table><p className="rental-report-note muted">Cash contribution is rental receipts less recorded service costs. It excludes deposits, depreciation, finance costs and other overheads.</p></div> : !error && <div className="empty">Loading asset performance…</div>}</section>}

    <dialog ref={dialog} className="rental-dialog" onCancel={() => { setSelected(null); setReturning(false); }} onClose={() => { setSelected(null); setReturning(false); }}>
      {selected && <><header><div><p className="rental-eyebrow">{selected.data.reference}</p><h2>{returning ? 'Return inspection' : label('assets', selected.data.assetId)}</h2></div><button className="button subtle" aria-label="Close reservation" onClick={() => setSelected(null)}><X size={19}/></button></header><p className="muted">{label('customers', selected.data.customerId)}</p>{error && <p className="error" role="alert">{error}</p>}
      {returning && canWrite ? <form onSubmit={completeReturn}><label className="field">Return condition<select className="input" value={condition} onChange={event => setCondition(event.target.value)}>{['excellent', 'good', 'fair', 'damaged'].map(value => <option key={value}>{value}</option>)}</select></label><label className="field">Agreed damage charge ({currency})<input className="input" type="number" min="0" step="0.01" required value={damage} onChange={event => setDamage(event.target.value)}/></label><label className="field">Inspection notes<textarea className="input" rows={3} required={Number(damage) > 0} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Condition, accessories, fuel level and any damage…"/></label><label className="rental-check"><input type="checkbox" checked={checked} required onChange={event => setChecked(event.target.checked)}/>I checked the asset identity, accessories and condition.</label><p className="muted rental-fineprint">Late charges use the agreed daily rate for each started day after the return deadline. The server calculates the final settlement when you save.</p><footer><button className="button" type="button" onClick={() => setSelected(null)}>Cancel</button><button className="button primary" disabled={pending || !checked}>{pending ? 'Saving…' : 'Complete return'}</button></footer></form> : <><dl className="rental-booking-summary"><div><dt>Rental period</dt><dd>{shortDate(selected.data.startAt)} – {shortDate(selected.data.endAt)}</dd></div><div><dt>Agreed daily rate</dt><dd>{money(selected.data.dailyRate)}</dd></div><div><dt>Rental total</dt><dd>{money(selected.data.total)}</dd></div><div><dt>Deposit collected</dt><dd>{money(selected.data.depositPaid ?? 0)}</dd></div><div><dt>Status</dt><dd className="badge">{selected.data.status}</dd></div></dl>{selected.data.notes && <p className="rental-booking-notes">{selected.data.notes}</p>}<footer><button className="button" onClick={() => { setSelected(null); navigate('bookings'); }}>Open reservations</button>{canWrite && selected.data.status === 'confirmed' && <button className="button primary" disabled={pending || Date.parse(selected.data.startAt) > Date.now() || Date.parse(selected.data.endAt) <= Date.now()} onClick={() => dispatch(selected)}>{pending ? 'Dispatching…' : 'Dispatch asset'}</button>}{canWrite && selected.data.status === 'dispatched' && <button className="button primary" onClick={() => { setReturning(true); setCondition('good'); setDamage('0'); setNotes(''); setChecked(false); }}>Inspect & return</button>}</footer></>}
      </>}
    </dialog>
  </div>;
}
