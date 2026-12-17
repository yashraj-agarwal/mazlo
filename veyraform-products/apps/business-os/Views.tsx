import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Check, Package, RefreshCw, Truck, Warehouse } from 'lucide-react';
import type { EntityRecord, UserSession } from '../../packages/shared/types.js';
import './business.css';

type Api = <T = any>(path: string, init?: RequestInit) => Promise<T>;
interface Props { api: Api; navigate(resource: string): void; session: UserSession; currency: string; }
interface Stock { id: string; name: string; sku: string; category: string; status: string; quantity: number; reorderPoint: number; value: number; locations: {warehouseId: string; warehouse: string; quantity: number}[]; }
interface State {
  stock: Stock[]; lowStock: Stock[]; warehouses: EntityRecord[]; purchaseOrders: EntityRecord[]; salesOrders: EntityRecord[];
  movements: EntityRecord[]; outstanding: (EntityRecord & {paid: number; outstanding: number})[];
  sales: number; purchases: number; receivables: number; payables: number; stockValue: number; expenseTotal: number;
  estimatedGrossProfit: number; salesTax: number; purchaseTax: number; salesByMonth: {label: string; value: number}[];
}

export function ProductHome({ api, navigate, session, currency }: Props) {
  const [state, setState] = useState<State>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [query, setQuery] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [notice, setNotice] = useState('');
  const [returnOrder, setReturnOrder] = useState<{order: EntityRecord; kind: 'purchase' | 'sales'}>();
  const canWrite = ['admin', 'manager', 'member'].includes(session.role);
  const canReturn = ['admin', 'manager'].includes(session.role);
  const money = (amount: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount / 100);
  const reload = useCallback(async () => { setError(''); try { setState(await api<State>('/actions/operations-state', { method: 'POST', body: '{}' })); } catch (e) { setError(e instanceof Error ? e.message : 'Could not load operations.'); } }, [api]);
  useEffect(() => { void reload(); }, [reload]);
  async function advance(order: EntityRecord, kind: 'purchase' | 'sales') {
    setBusy(order.id); setError(''); setNotice('');
    try {
      await api('/actions/advance-order', { method: 'POST', body: JSON.stringify({ id: order.id, kind, version: order.version }) });
      setNotice(`${order.data.number} ${order.data.status === 'draft' ? 'confirmed' : kind === 'purchase' ? 'received into inventory' : 'dispatched from inventory'}.`);
      await reload();
    } catch(e) { setError(e instanceof Error ? e.message : 'Could not update the order.'); } finally { setBusy(''); }
  }
  const loading = !state;
  const stock = (state?.stock ?? []).filter(s => `${s.name} ${s.sku} ${s.category}`.toLowerCase().includes(query.toLowerCase())).map(s => {
    if (!warehouse) return s;
    const quantity = s.locations.find(l => l.warehouseId === warehouse)?.quantity ?? 0;
    return { ...s, quantity };
  });
  const orderGroup = (kind: 'purchase' | 'sales') => {
    const allOrders = kind === 'purchase' ? state?.purchaseOrders ?? [] : state?.salesOrders ?? [];
    const orders = allOrders.filter(o => ['draft', 'confirmed'].includes(o.data.status));
    return <section className="panel bos-orders">
      <div className="bos-section-title"><div><span className="bos-eyebrow">{kind === 'purchase' ? 'INBOUND' : 'OUTBOUND'}</span><h2>{kind === 'purchase' ? 'Purchasing queue' : 'Ready for fulfilment'}</h2></div>
        <button className="button subtle" onClick={() => navigate(kind === 'purchase' ? 'purchase-orders' : 'sales-orders')}>View all <ArrowRight size={15}/></button></div>
      {!orders.length ? <div className="empty"><Check size={20}/><p>No open {kind} orders.</p></div> : orders.slice(0, 5).map(order => <div className="bos-order-row" key={order.id}>
        <div className={`bos-order-icon ${kind}`} aria-hidden="true">{kind === 'purchase' ? <ArrowDownLeft size={18}/> : <ArrowUpRight size={18}/>}</div>
        <div className="bos-order-details"><strong>{order.data.number}</strong><span className="muted">{order.data.items.reduce((s: number, x: any) => s + x.quantity, 0)} units · {order.data.expectedDate ? `Due ${order.data.expectedDate}` : 'No due date'}</span></div>
        <div className="bos-order-value"><strong>{money(order.data.total)}</strong><span className="badge">{order.data.status}</span></div>
        {canWrite && <button className={`button ${order.data.status === 'confirmed' ? 'primary' : 'subtle'}`} disabled={!!busy} onClick={() => void advance(order, kind)}>{busy === order.id ? 'Saving…' : order.data.status === 'draft' ? 'Confirm' : kind === 'purchase' ? 'Receive' : 'Dispatch'}</button>}
      </div>)}
      {canReturn && allOrders.some(o => ['received','dispatched'].includes(o.data.status)) && <details className="bos-return-list"><summary>Process a return</summary>{allOrders.filter(o => ['received','dispatched'].includes(o.data.status)).map(order => <button key={order.id} className="button subtle" onClick={() => setReturnOrder({order,kind})}>{order.data.number} <ArrowRight size={14}/></button>)}</details>}
    </section>;
  };
  return <div className="bos-home">
    <div className="bos-page-heading"><div><p className="bos-eyebrow">BUSINESS OS / OPERATIONS</p><h1 className="page-title">Keep business moving.</h1><p className="muted">Your inventory, orders and cash position. One clear view.</p></div><div className="toolbar"><button className="button subtle" onClick={() => void reload()} aria-label="Refresh operations"><RefreshCw size={16}/></button>{canWrite && <button className="button primary" onClick={() => navigate('sales-orders')}>New sales order <ArrowRight size={16}/></button>}</div></div>
    {error && <div className="error" role="alert">{error} <button className="button subtle" onClick={() => void reload()}>Retry</button></div>}
    {notice && <div className="bos-notice" role="status"><Check size={16}/>{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')}>×</button></div>}
    {loading ? <div className="bos-skeleton" role="status" aria-label="Loading operations"><div/><div/><div/><div/></div> : <>
      <div className="metric-grid bos-metrics">
        {[['Sales invoiced', money(state.sales), 'Issued invoices · all time'], ['Inventory value', money(state.stockValue), 'At current catalogue cost'], ['Receivables', money(state.receivables), 'Unpaid customer invoices'], ['Replenishment', String(state.lowStock.length).padStart(2, '0'), `${state.stock.filter(s => s.status === 'active').length} active catalogue items`]].map(([label,value,detail], i) => <div className="metric" key={label}><span>{label}</span><strong className={i === 3 && state.lowStock.length ? 'bos-warning-text' : ''}>{value}</strong><small>{detail}</small></div>)}
      </div>
      <div className="bos-main-grid">
        <section className="panel bos-stock-panel">
          <div className="bos-section-title"><div><span className="bos-eyebrow">LIVE INVENTORY</span><h2>Stock position</h2></div><button className="button subtle" onClick={() => navigate('stock-movements')}>Movement ledger <ArrowRight size={15}/></button></div>
          <div className="bos-stock-tools"><input className="input" type="search" placeholder="Search name, SKU or category" aria-label="Search inventory" value={query} onChange={e => setQuery(e.target.value)}/><select className="input" aria-label="Warehouse filter" value={warehouse} onChange={e => setWarehouse(e.target.value)}><option value="">All warehouses</option>{state.warehouses.map(w => <option key={w.id} value={w.id}>{w.data.name}</option>)}</select></div>
          <div className="table-wrap"><table className="bos-table"><thead><tr><th>Product</th><th>Category</th><th className="bos-number">On hand</th><th className="bos-number">Reorder at</th><th>Stock status</th></tr></thead><tbody>{stock.slice(0, showAll ? undefined : 8).map(product => <tr key={product.id}><td><button className="bos-text-button" onClick={() => navigate('products')}><strong>{product.name}</strong><small>{product.sku}</small></button></td><td className="muted">{product.category || '—'}</td><td className="bos-number"><strong>{product.quantity.toLocaleString()}</strong></td><td className="bos-number muted">{product.reorderPoint}</td><td><span className={`bos-stock-status ${product.quantity <= product.reorderPoint ? 'low' : 'healthy'}`}><i/>{product.quantity === 0 ? 'Out of stock' : product.quantity <= product.reorderPoint ? 'Low stock' : 'Healthy'}</span></td></tr>)}</tbody></table>{!stock.length && <div className="empty"><Package size={22}/><p>No products match this view.</p></div>}</div>
          <div className="bos-table-footer"><span className="muted">{warehouse ? 'Selected warehouse' : `${state.warehouses.length} warehouses`} · {stock.length} products</span>{stock.length > 8 && <button className="button subtle" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : 'Show all'}</button>}<button className="button subtle" onClick={() => navigate('products')}>Manage catalogue <ArrowRight size={14}/></button></div>
        </section>
        <aside className="panel bos-attention"><span className="bos-eyebrow">ATTENTION REQUIRED</span><h2>Stay one step ahead.</h2><p className="muted">Replenish stock before it interrupts your next order.</p>
          {state.lowStock.length ? state.lowStock.slice(0, 5).map(p => <div className="bos-low-row" key={p.id}><div className="bos-low-icon"><Package size={18}/></div><div><strong>{p.name}</strong><span className="muted">{p.quantity} left · reorder at {p.reorderPoint}</span></div><span className="bos-low-count">{p.quantity}</span></div>) : <div className="empty"><Check size={22}/><p>Every active product is above its threshold.</p></div>}
          <button className="button primary bos-full" onClick={() => navigate('purchase-orders')}>Plan a purchase <ArrowRight size={15}/></button>
          <div className="bos-location-note"><Warehouse size={17}/><span>Reorder thresholds apply to total stock across all warehouses.</span></div>
        </aside>
      </div>
      <div className="bos-two-col">{orderGroup('purchase')}{orderGroup('sales')}</div>
      <div className="bos-two-col bos-bottom">
        <section className="panel"><div className="bos-section-title"><div><span className="bos-eyebrow">FINANCIAL POSITION</span><h2>Know what is outstanding.</h2></div><button className="button subtle" onClick={() => navigate('invoices')}>Invoices <ArrowRight size={14}/></button></div><div className="bos-finance-grid"><div><span>Customer receivables</span><strong>{money(state.receivables)}</strong></div><div><span>Supplier payables</span><strong>{money(state.payables)}</strong></div><div><span>Operating expenses</span><strong>{money(state.expenseTotal)}</strong></div><div><span>Dispatch margin estimate</span><strong>{money(state.estimatedGrossProfit)}</strong></div></div><p className="bos-footnote">Management figures, not statutory accounts. Margin uses dispatch-time catalogue cost, excludes operating expenses, and is not adjusted for returns.</p></section>
        <section className="panel"><div className="bos-section-title"><div><span className="bos-eyebrow">RECENT MOVEMENTS</span><h2>A traceable operation.</h2></div><Truck size={20} className="muted"/></div>{state.movements.slice(0,4).map(m => <div className="bos-movement" key={m.id}><span className={`bos-movement-dot ${m.data.type}`}/><div><strong>{state.stock.find(p => p.id === m.data.productId)?.name ?? 'Product'}</strong><small className="muted">{m.data.reason}</small></div><span className="bos-movement-qty">{m.data.type.includes('out') || m.data.type === 'issue' ? '−' : m.data.type === 'transfer' ? '↔' : '+'}{m.data.quantity}</span></div>)}{!state.movements.length && <p className="empty">Post a stock movement to begin your inventory history.</p>}</section>
      </div>
    </>}
    {returnOrder && <ReturnDialog {...returnOrder} stock={state?.stock ?? []} api={api} onClose={() => setReturnOrder(undefined)} onDone={() => { setReturnOrder(undefined); setNotice('Return recorded. Inventory has been updated; invoice credits are handled separately.'); void reload(); }}/>} 
  </div>;
}

function ReturnDialog({order, kind, stock, api, onClose, onDone}: {order: EntityRecord; kind: 'purchase' | 'sales'; stock: Stock[]; api: Api; onClose(): void; onDone(): void}) {
  const [productId,setProductId] = useState(order.data.items[0]?.productId ?? '');
  const [quantity,setQuantity] = useState(1);
  const [reason,setReason] = useState('');
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  return <div className="bos-modal-backdrop" onClick={onClose}><section className="panel bos-modal" role="dialog" aria-modal="true" aria-labelledby="return-title" onClick={e => e.stopPropagation()}><h2 id="return-title">Return against {order.data.number}</h2><p className="muted">This posts inventory only. Any invoice credit or refund must be recorded in your accounting system.</p><form onSubmit={async e => {e.preventDefault();setSaving(true);setError('');try { await api('/actions/inventory-return',{method:'POST',body:JSON.stringify({orderId:order.id,kind,productId,quantity,reason})});onDone();} catch(e) {setError(e instanceof Error ? e.message : 'Return failed.');}finally{setSaving(false);}}}>
    <label className="field">Product<select className="input" value={productId} onChange={e => setProductId(e.target.value)}>{[...new Set<string>(order.data.items.map((x:any) => x.productId))].map(id => <option key={id} value={id}>{stock.find(s => s.id === id)?.name ?? id}</option>)}</select></label>
    <label className="field">Quantity<input className="input" type="number" min={1} max={1000000} step={1} required value={quantity} onChange={e => setQuantity(Number(e.target.value))}/></label>
    <label className="field">Reason<input className="input" required maxLength={200} value={reason} onChange={e => setReason(e.target.value)}/></label>
    {error && <p className="error" role="alert">{error}</p>}<div className="toolbar"><button type="button" className="button subtle" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="button primary" disabled={saving}>{saving ? 'Recording…' : 'Record return'}</button></div>
  </form></section></div>;
}
