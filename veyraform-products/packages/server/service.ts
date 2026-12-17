import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AppError, type ProductModule, type ServiceContext, type Tx } from './contracts.js';
import { requireWrite } from '../auth/index.js';
import type { EntityRecord, UserSession } from '../shared/types.js';
export function createContext(tx: Tx, user: UserSession, module: ProductModule, internal = false, clientAction = false): ServiceContext {
  const product = module.definition.id;
  const resourceDefinition = (key: string) => { const def = module.definition.resources.find(x => x.key===key); if (!def || !module.resources[key]) throw new AppError(404,'Resource not found.'); return def; };
  const checkRead = (resource: string) => { const def = resourceDefinition(resource); if(user.role==='client' && (!def.clientVisible || def.clientActionOnly)) throw new AppError(403,'This section is not available in the client portal.'); };
  const visible = (row: EntityRecord) => user.role!=='client' || (!!user.clientId && row.data.clientId === user.clientId);
  const ctx: ServiceContext = {
    tx,user,
    async list(resource) { checkRead(resource); const r = await tx.query<EntityRecord>('SELECT * FROM records WHERE tenant_id=$1 AND product=$2 AND resource=$3 ORDER BY created_at DESC',[user.tenantId,product,resource]); return r.rows.filter(visible); },
    async get(resource,id) { checkRead(resource); z.uuid().parse(id); const r = await tx.query<EntityRecord>('SELECT * FROM records WHERE tenant_id=$1 AND product=$2 AND resource=$3 AND id=$4 FOR UPDATE',[user.tenantId,product,resource,id]); if(!r.rows[0] || !visible(r.rows[0])) throw new AppError(404,'Record not found.'); return r.rows[0]; },
    async create(resource,data) { return save(resource,data); },
    async update(resource,id,data) { return save(resource,data,await ctx.get(resource,id)); },
    async audit(action,resource,id,detail={}) { await tx.query('INSERT INTO audit_logs(id,tenant_id,user_id,product,action,resource,record_id,detail) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),user.tenantId,user.id,product,action,resource,id,JSON.stringify(detail)]); }
  };
  async function save(resource: string, input: Record<string,any>, previous?: EntityRecord) {
    const def=resourceDefinition(resource), hooks=module.resources[resource];
    const clientCreate = clientAction && user.role === 'client' && !!user.clientId && !previous && def.clientVisible && module.clientWriteResources?.includes(resource);
    if(!internal && !clientCreate) requireWrite(user);
    const { _id: seedId, ...fields } = input;
    // Internal hook-created ledger records bypass UI readOnly, never validation or tenant ownership.
    let data=hooks.schema.parse({...previous?.data,...fields,...(clientCreate ? {clientId:user.clientId} : {})});
    for(const field of def.fields) if(field.reference && data[field.key]) await ctx.get(field.reference,data[field.key]);
    if(hooks.beforeSave) data=await hooks.beforeSave(ctx,data,previous);
    const id=previous?.id || (internal && seedId ? z.uuid().parse(seedId) : randomUUID());
    const result=previous ? await tx.query<EntityRecord>('UPDATE records SET data=$1,version=version+1,updated_at=now() WHERE tenant_id=$2 AND id=$3 RETURNING *',[JSON.stringify(data),user.tenantId,id]) : await tx.query<EntityRecord>('INSERT INTO records(id,tenant_id,product,resource,data) VALUES($1,$2,$3,$4,$5) RETURNING *',[id,user.tenantId,product,resource,JSON.stringify(data)]);
    const record=result.rows[0];
    if(hooks.afterSave) await hooks.afterSave(ctx,record,previous);
    await ctx.audit(previous?'update':'create',resource,id,{version:record.version});
    return record;
  }
  return ctx;
}
export async function deleteRecord(ctx: ServiceContext, module: ProductModule, resource: string, id: string, version: number) {
  requireWrite(ctx.user);
  const record=await ctx.get(resource,id);
  if(record.version!==version) throw new AppError(409,'This record changed. Reload it before deleting.','VERSION_CONFLICT');
  for(const def of module.definition.resources) for(const field of def.fields.filter(f=>f.reference===resource)) {
    const result=await ctx.tx.query('SELECT id FROM records WHERE tenant_id=$1 AND product=$2 AND resource=$3 AND data->>$4=$5 LIMIT 1',[ctx.user.tenantId,module.definition.id,def.key,field.key,id]);
    if(result.rows.length) throw new AppError(409,`This record is used by ${def.label.toLowerCase()}. Remove those links first.`);
  }
  await module.resources[resource].beforeDelete?.(ctx,record);
  await ctx.tx.query('DELETE FROM records WHERE tenant_id=$1 AND id=$2',[ctx.user.tenantId,id]);
  await ctx.audit('delete',resource,id);
}
