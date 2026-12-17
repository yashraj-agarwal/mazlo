import { Plus, Trash2 } from 'lucide-react';
import type { EntityRecord } from '../shared/types.js';

type Item = { description?: string; productId?: string; quantity: number; unitPrice: number; taxBps: number; discountBps?: number };

export function LineItems({ value, onChange, disabled, products, currency }: {
  value: Item[]; onChange: (items:Item[])=>void; disabled?:boolean; products?:EntityRecord[]; currency:string;
}) {
  const change=(index:number,patch:Partial<Item>)=>onChange(value.map((item,i)=>i===index?{...item,...patch}:item));
  return <div className="line-editor">
    {value.map((item,index)=><fieldset key={index} disabled={disabled}>
      <legend>Item {index+1}</legend>
      {products?<label>Product<select required value={item.productId||''} onChange={event=>{
        const product=products.find(row=>row.id===event.target.value);
        change(index,{productId:event.target.value,...(product?{unitPrice:product.data.sellingPrice||0,taxBps:product.data.taxBps||0}:{})});
      }}><option value="">Select product</option>{products.map(row=><option key={row.id} value={row.id}>{row.data.name} · {row.data.sku}</option>)}</select></label>
      :<label>Description<input required value={item.description||''} onChange={event=>change(index,{description:event.target.value})}/></label>}
      <label>Quantity<input type="number" min={1} step={1} required value={item.quantity||''} onChange={event=>change(index,{quantity:Number(event.target.value)})}/></label>
      <label>Unit price ({currency})<input type="number" min={0} step=".01" required value={item.unitPrice/100} onChange={event=>change(index,{unitPrice:Math.round(Number(event.target.value)*100)})}/></label>
      <label>Tax (%)<input type="number" min={0} max={100} step=".01" value={item.taxBps/100} onChange={event=>change(index,{taxBps:Math.round(Number(event.target.value)*100)})}/></label>
      {products&&<label>Discount (%)<input type="number" min={0} max={100} step=".01" value={(item.discountBps||0)/100} onChange={event=>change(index,{discountBps:Math.round(Number(event.target.value)*100)})}/></label>}
      {!disabled&&<button type="button" className="icon-button" aria-label={`Remove item ${index+1}`} onClick={()=>onChange(value.filter((_,i)=>i!==index))}><Trash2 size={16}/></button>}
    </fieldset>)}
    {!disabled&&value.length<200&&<button type="button" className="button" onClick={()=>onChange([...value,{...(products?{productId:''}:{description:''}),quantity:1,unitPrice:0,taxBps:0}])}><Plus size={14}/>Add line item</button>}
    {!value.length&&<p className="muted">No line items added.</p>}
  </div>;
}
