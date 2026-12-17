import express, { type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { extractTextMessage, verifyMetaSignature } from './domain.js';
import { z } from 'zod';
import { definition } from './config.js';
import { seed } from './seed.js';
import { AppError, type Database, type ProductModule, type ServiceContext } from '../../packages/server/contracts.js';
import type { EntityRecord } from '../../packages/shared/types.js';

const emptySchema = z.record(z.string(), z.unknown());
const conversationSchema = z.object({ customerName: z.string().min(1).max(160), phone: z.string().min(5).max(32), status: z.enum(['open','pending','resolved']), assignedTo: z.string().max(160).default(''), labels: z.array(z.string().max(40)).max(30).default([]), notes: z.string().max(5000).default(''), lastMessage: z.string().max(5000).default(''), lastMessageAt: z.string().max(40).default(''), unread: z.number().int().min(0).max(99999).default(0) });
const templateSchema = z.object({ name:z.string().min(1).max(120), templateName:z.string().regex(/^[a-z0-9_]{1,512}$/), language:z.string().min(2).max(16), body:z.string().max(5000).default(''), active:z.enum(['true','false']) });
const ruleSchema = z.object({ keyword:z.string().min(1).max(100), label:z.string().max(40).default(''), assignTo:z.string().max(160).default(''), active:z.enum(['true','false']) });
const canWrite = (ctx: ServiceContext) => { if (!['admin','manager','member'].includes(ctx.user.role)) throw new AppError(403, 'Your role cannot manage conversations.'); };
const isoNow = () => new Date().toISOString();
const json = (v:unknown) => JSON.stringify(v);
type N8nEndpoint = { url: string; token: string };
function n8nEndpoint(tenantId:string): N8nEndpoint {
  const configured=process.env.N8N_WEBHOOK_URL?.trim();
  if(!configured) throw new AppError(503,'Workflow delivery is disabled until N8N_WEBHOOK_URL is configured.');
  if(!process.env.N8N_TENANT_ID || process.env.N8N_TENANT_ID!==tenantId) throw new AppError(403,'Workflow delivery is not enabled for this organization.');
  let url:URL;
  try { url=new URL(configured); } catch { throw new AppError(503,'N8N_WEBHOOK_URL must be a valid HTTPS URL.'); }
  const localDevelopment=process.env.NODE_ENV!=='production' && url.protocol==='http:' && ['localhost','127.0.0.1','::1'].includes(url.hostname);
  if((url.protocol!=='https:' && !localDevelopment) || url.username || url.password)
    throw new AppError(503,'N8N_WEBHOOK_URL must use HTTPS and cannot contain embedded credentials.');
  return {url:url.toString(),token:process.env.N8N_WEBHOOK_TOKEN||''};
}
async function dispatchWorkflow(ctx:ServiceContext, execution:EntityRecord, endpoint:N8nEndpoint) {
  const attempt=Number(execution.data.attempts||0)+1, updatedAt=isoNow();
  try {
    const response=await fetch(endpoint.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json','X-Veyraform-Execution-ID':execution.id,...(endpoint.token?{Authorization:`Bearer ${endpoint.token}`}:{})},body:json({executionId:execution.id,tenantId:ctx.user.tenantId,event:execution.data.event,attempt,conversationId:execution.data.conversationId,data:execution.data.payload})});
    const status=response.ok?'delivered':'failed', lastError=response.ok?'':`n8n returned HTTP ${response.status}.`;
    const saved=await ctx.update('automation-runs',execution.id,{...execution.data,status,attempts:attempt,httpStatus:response.status,lastError,updatedAt});
    await ctx.audit('connect.workflow.attempted','automation-runs',execution.id,{status,attempt,httpStatus:response.status});
    return saved;
  } catch(error) {
    const lastError=error instanceof Error && error.name==='TimeoutError'?'n8n request timed out after 10 seconds; delivery outcome is unknown.':'n8n connection failed; delivery outcome is unknown.';
    const saved=await ctx.update('automation-runs',execution.id,{...execution.data,status:'unknown',attempts:attempt,httpStatus:0,lastError,updatedAt});
    await ctx.audit('connect.workflow.attempted','automation-runs',execution.id,{status:'unknown',attempt});
    return saved;
  }
}

function registerWhatsAppWebhook(router: express.Router, db: Database) {
  router.get('/whatsapp', (req,res) => {
    const mode=String(req.query['hub.mode']||''), token=String(req.query['hub.verify_token']||''), challenge=String(req.query['hub.challenge']||'');
    if (mode!=='subscribe' || !token || !challenge) return res.sendStatus(400);
    db.query('SELECT public.connect_verify_token_valid($1) AS valid',[token]).then(r=>r.rows[0]?.valid ? res.status(200).type('text/plain').send(challenge) : res.sendStatus(403)).catch(()=>res.sendStatus(500));
  });
  router.post('/whatsapp', express.raw({type:'application/json',limit:'1mb'}), async (req:Request,res:Response,next:NextFunction) => {
    try {
      const secret=process.env.WHATSAPP_APP_SECRET, signature=req.get('x-hub-signature-256')||'';
      if (!secret) return res.status(503).json({error:'WhatsApp webhook secret is not configured.'});
      const raw=Buffer.isBuffer(req.body)?req.body:Buffer.alloc(0);
      if(!verifyMetaSignature(raw,signature,secret)) return res.sendStatus(401);
      const body=JSON.parse(raw.toString('utf8'));
      if(body.object!=='whatsapp_business_account') return res.sendStatus(404);
      for(const entry of body.entry||[]) for(const change of entry.changes||[]) {
        const value=change.value||{}, phoneId=value.metadata?.phone_number_id;
        if(!phoneId) continue;
        const channel=(await db.query('SELECT public.connect_channel_tenant_for_phone($1) AS tenant_id',[String(phoneId)])).rows[0];
        if(!channel?.tenant_id) continue;
        const tenantId=channel.tenant_id;
        await db.transaction(async tx=>{
          for(const msg of value.messages||[]) {
            const eventId=String(msg.id||''); if(!eventId) continue;
            const inserted=await tx.query('INSERT INTO connect_webhook_events(tenant_id,event_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING event_id',[tenantId,eventId]);
            if(!inserted.rows.length) continue;
            const phone=String(msg.from||''), contact=(value.contacts||[]).find((c:any)=>c.wa_id===phone), name=String(contact?.profile?.name||phone), text=String(msg.text?.body||msg.button?.text||msg.interactive?.button_reply?.title||`[${msg.type||'message'}]`);
            const matched=await tx.query("SELECT id,data FROM records WHERE tenant_id=$1 AND product='connect' AND resource='conversations' AND data->>'phone'=$2 LIMIT 1",[tenantId,phone]);
            let convId:string, data:any;
            if(matched.rows.length) { convId=matched.rows[0].id; data=matched.rows[0].data; }
            else { convId=randomUUID(); data={customerName:name,phone,status:'open',assignedTo:'',labels:[],notes:'',unread:0}; }
            const at=new Date(Number(msg.timestamp||Math.floor(Date.now()/1000))*1000).toISOString();
            const eventText=text.slice(0,5000);
            data={...data,customerName:data.customerName||name,lastMessage:eventText,lastMessageAt:at,unread:(Number(data.unread)||0)+1,status:data.status==='resolved'?'open':data.status};
            await tx.query("INSERT INTO records(id,tenant_id,product,resource,data) VALUES($1,$2,'connect','conversations',$3) ON CONFLICT(tenant_id,id) DO UPDATE SET data=EXCLUDED.data,version=records.version+1,updated_at=now()",[convId,tenantId,json(data)]);
            const messageId=randomUUID();
            await tx.query("INSERT INTO records(id,tenant_id,product,resource,data) VALUES($1,$2,'connect','messages',$3)",[messageId,tenantId,json({conversationId:convId,phone,direction:'inbound',text:eventText,status:'received',createdAt:at,providerId:eventId})]);
            const rules=await tx.query("SELECT data FROM records WHERE tenant_id=$1 AND product='connect' AND resource='keyword-rules' AND data->>'active'='true'",[tenantId]);
            for(const row of rules.rows) if(eventText.toLowerCase().includes(String(row.data.keyword).toLowerCase())) {
              if(row.data.label && !data.labels.includes(row.data.label)) data.labels=[...data.labels,row.data.label];
              if(row.data.assignTo) data.assignedTo=row.data.assignTo;
            }
            if(rules.rows.length) await tx.query("UPDATE records SET data=$1,version=version+1,updated_at=now() WHERE tenant_id=$2 AND product='connect' AND resource='conversations' AND id=$3",[json(data),tenantId,convId]);
          }
          for(const status of value.statuses||[]) {
            const result=await tx.query("SELECT id,data FROM records WHERE tenant_id=$1 AND product='connect' AND resource='messages' AND data->>'providerId'=$2",[tenantId,String(status.id||'')]);
            if(result.rows.length) await tx.query('UPDATE records SET data=jsonb_set(data,\'{status}\',$1::jsonb),version=version+1,updated_at=now() WHERE tenant_id=$2 AND id=$3',[json(String(status.status||'unknown')),tenantId,result.rows[0].id]);
          }
        });
      }
      res.sendStatus(200);
    } catch(error) { next(error); }
  });
}

export const productModule: ProductModule = {
  definition, seed,
  resources: {
    conversations: { schema:conversationSchema, async beforeSave(ctx,data,previous) { canWrite(ctx); const dup=await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='connect' AND resource='conversations' AND data->>'phone'=$2 AND id<>$3 LIMIT 1",[ctx.user.tenantId,data.phone,previous?.id||'00000000-0000-0000-0000-000000000000']); if(dup.rows.length) throw new AppError(409,'A conversation for this WhatsApp number already exists.'); return data; } },
    messages: { schema:emptySchema, beforeDelete(){ throw new AppError(403,'Message history is retained.'); } },
    templates: { schema:templateSchema, async beforeSave(ctx,data){canWrite(ctx);return data;} },
    'keyword-rules': { schema:ruleSchema, async beforeSave(ctx,data){canWrite(ctx);return data;} },
    'automation-runs': { schema:emptySchema, beforeDelete(){throw new AppError(409,'Automation execution history is retained.');} },
  },
  async dashboard(ctx) {
    const conversations=await ctx.list('conversations'), messages=await ctx.list('messages');
    const today=new Date(); today.setHours(0,0,0,0);
    return { metrics:[{label:'Open conversations',value:conversations.filter(r=>r.data.status==='open').length},{label:'Waiting on customer',value:conversations.filter(r=>r.data.status==='pending').length},{label:'Unread messages',value:conversations.reduce((s,r)=>s+(Number(r.data.unread)||0),0)},{label:'Messages today',value:messages.filter(r=>new Date(r.data.createdAt||0)>=today).length}], charts:[],attention:conversations.filter(r=>r.data.status==='open').slice(0,8).map(r=>({id:r.id,title:r.data.customerName,detail:r.data.lastMessage||r.data.phone,resource:'conversations',status:r.data.status})) };
  },
  actions: {
    async 'mark-read'(ctx,payload) { canWrite(ctx); const row=await ctx.get('conversations',z.string().uuid().parse(payload.id)); return ctx.update('conversations',row.id,{...row.data,unread:0}); },
    async 'send-message'(ctx,payload) {
      canWrite(ctx); const input=z.object({conversationId:z.string().uuid(),text:z.string().min(1).max(4096)}).parse(payload), conv=await ctx.get('conversations',input.conversationId);
      const demo=process.env.CONNECT_DEMO_MODE==='true';
      const token=process.env.WHATSAPP_ACCESS_TOKEN, phoneId=process.env.WHATSAPP_PHONE_NUMBER_ID;
      if(!demo && (!token||!phoneId)) throw new AppError(503,'WhatsApp sending is unavailable: configure WhatsApp credentials or explicitly enable CONNECT_DEMO_MODE.');
      if(!demo) {
        const channel=await ctx.tx.query('SELECT phone_number_id FROM connect_channels WHERE tenant_id=$1',[ctx.user.tenantId]);
        if(!channel.rows.length || channel.rows[0].phone_number_id!==phoneId) throw new AppError(403,'This organization is not authorized for the configured WhatsApp phone number.');
      }
      let providerId='demo-'+randomUUID(), status='sent';
      if(!demo) {
        const response=await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION||'v23.0'}/${encodeURIComponent(phoneId!)}/messages`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:json({messaging_product:'whatsapp',recipient_type:'individual',to:conv.data.phone,type:'text',text:{body:input.text}}),signal:AbortSignal.timeout(12000)});
        const result:any=await response.json(); if(!response.ok) throw new AppError(502,`WhatsApp rejected the message (${response.status}).`,'WHATSAPP_ERROR'); providerId=result.messages?.[0]?.id||providerId;
      }
      const record=await ctx.create('messages',{conversationId:conv.id,phone:conv.data.phone,direction:'outbound',text:input.text,status,createdAt:isoNow(),providerId});
      await ctx.update('conversations',conv.id,{...conv.data,lastMessage:input.text,lastMessageAt:isoNow(),status:'pending'});
      await ctx.audit('connect.message.sent','conversations',conv.id,{messageId:record.id,providerId,demo}); return {message:record,demo};
    },
    async 'run-workflow'(ctx,payload) {
      canWrite(ctx);
      const input=z.object({conversationId:z.string().uuid(),event:z.enum(['conversation.opened','conversation.resolved','conversation.needs_followup'])}).parse(payload);
      const endpoint=n8nEndpoint(ctx.user.tenantId);
      const conversation=await ctx.get('conversations',input.conversationId);
      const execution=await ctx.create('automation-runs',{event:input.event,conversationId:conversation.id,status:'pending',attempts:0,lastError:'',httpStatus:0,createdAt:isoNow(),updatedAt:isoNow(),payload:{customerName:conversation.data.customerName,phone:conversation.data.phone,status:conversation.data.status,assignedTo:conversation.data.assignedTo,labels:conversation.data.labels,lastMessage:conversation.data.lastMessage}});
      return dispatchWorkflow(ctx,execution,endpoint);
    },
    async 'retry-workflow'(ctx,payload) {
      canWrite(ctx);
      const endpoint=n8nEndpoint(ctx.user.tenantId);
      const execution=await ctx.get('automation-runs',z.string().uuid().parse(payload.id));
      if(execution.data.status!=='failed') throw new AppError(409,'Only failed workflow executions can be retried.');
      if(Number(execution.data.attempts)>=5) throw new AppError(409,'This workflow execution reached the five-attempt limit.');
      return dispatchWorkflow(ctx,execution,endpoint);
    },
  },
  registerPublicRoutes:registerWhatsAppWebhook,
};











