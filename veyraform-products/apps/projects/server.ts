import { z } from 'zod';
import type { EntityRecord } from '../../packages/shared/types.js';
import { AppError, type ProductModule, type ServiceContext } from '../../packages/server/contracts.js';
import { definition } from './config.js';
import { clientSchema, projectSchema, taskSchema, milestoneSchema, timeSchema, documentSchema, invoiceSchema, paymentSchema, requestSchema, commentSchema, templateSchema, timerSchema, portalSchema, validateDependencies, timeAmount, invoiceTotals, nextRecurringDate } from './domain.js';
import { seed } from './seed.js';

const writer=(c:ServiceContext)=>{if(!['admin','manager','member'].includes(c.user.role))throw new AppError(403,'Your role cannot change delivery records.');};
const manager=(c:ServiceContext)=>{if(!['admin','manager'].includes(c.user.role))throw new AppError(403,'Only managers can change billing and project configuration.');};
const guardVersion=(r:EntityRecord,v:number)=>{if(r.version!==v)throw new AppError(409,'This record changed. Reload before continuing.','VERSION_CONFLICT');};
async function project(ctx:ServiceContext,id:string){return ctx.get('projects',id);}
async function linked(ctx:ServiceContext,resource:string,key:string,id:string){for(const r of await ctx.list(resource))if(r.data[key]===id)throw new AppError(409,`This record is still used by ${resource}.`);}
const schemas:any={projects:projectSchema,tasks:taskSchema,milestones:milestoneSchema,clients:clientSchema,'time-entries':timeSchema,documents:documentSchema,invoices:invoiceSchema,payments:paymentSchema,requests:requestSchema,comments:commentSchema,templates:templateSchema,portal:portalSchema,timers:timerSchema};
export const productModule:ProductModule={definition,resources:Object.fromEntries(Object.entries(schemas).map(([key,schema])=>[key,{schema,async beforeSave(ctx:ServiceContext,data:any,previous?:EntityRecord){
  const clientPost=ctx.user.role==='client'&&['requests','comments'].includes(key);
  if(['invoices','payments','templates','portal'].includes(key))manager(ctx);else if(!clientPost)writer(ctx);
  if(clientPost){if(!ctx.user.clientId)throw new AppError(403,'Client account is not linked to an organisation.');const found=await ctx.tx.query<EntityRecord>("SELECT * FROM records WHERE tenant_id=$1 AND product='projects' AND resource='projects' AND id=$2 AND data->>'clientId'=$3",[ctx.user.tenantId,data.projectId,ctx.user.clientId]);if(!found.rows[0]||!found.rows[0].data.portalEnabled)throw new AppError(404,'Project not found.');if(key==='requests'){data.status='new';data.response='';data.authorId=ctx.user.id;}if(key==='comments'){data.authorName=ctx.user.name;data.authorId=ctx.user.id;if(data.taskId){const task=await ctx.tx.query("SELECT id FROM records WHERE tenant_id=$1 AND product='projects' AND resource='tasks' AND id=$2 AND data->>'projectId'=$3 AND data->>'clientId'=$4",[ctx.user.tenantId,data.taskId,data.projectId,ctx.user.clientId]);if(!task.rows.length)throw new AppError(422,'Task is not part of this shared project.');}}return data;}
  if(key==='projects'){await ctx.get('clients',data.clientId);if(ctx.user.role==='client')throw new AppError(403,'Clients cannot edit projects.');const tasks=previous ? (await ctx.list('tasks')).filter(task=>task.data.projectId===previous.id) : [];data.progress=tasks.length?Math.round(100*tasks.filter(task=>task.data.status==='done').length/tasks.length):0;return data;}
  if(key==='tasks'){const p=await project(ctx,data.projectId);const tasks=await ctx.list('tasks');validateDependencies(previous?.id??'',data.projectId,data.dependencies,tasks as any);if(data.assigneeUserId&&!p.data.memberUserIds.includes(data.assigneeUserId))throw new AppError(422,'Assignee must belong to the project team.');data.clientId=p.data.clientId;data.completedAt=data.status==='done'?previous?.data.completedAt||new Date().toISOString():'';if(data.status==='done'&&data.dependencies.some((id:string)=>tasks.find(t=>t.id===id)?.data.status!=='done'))throw new AppError(422,'Complete task dependencies first.');return data;}
  if(['milestones','documents','time-entries','invoices','requests','comments','timers'].includes(key)){const p=await project(ctx,data.projectId);data.clientId=p.data.clientId;if(ctx.user.role==='client'&&!p.data.portalEnabled)throw new AppError(403,'This project portal is not enabled.');}
  if(key==='time-entries'){const p=await project(ctx,data.projectId);const rate=data.hourlyRate??p.data.hourlyRate,cost=data.costRate??p.data.costRate;data.hourlyRate=rate;data.costRate=cost;data.userId=previous?.data.userId||ctx.user.id;data.billableAmount=data.billable?timeAmount(data.minutes,rate):0;data.costAmount=timeAmount(data.minutes,cost);if(data.taskId){const task=await ctx.get('tasks',data.taskId);if(task.data.projectId!==data.projectId)throw new AppError(422,'Task must belong to the selected project.');}if(data.invoiceId){manager(ctx);const invoice=await ctx.get('invoices',data.invoiceId);if(invoice.data.projectId!==data.projectId||invoice.data.status!=='draft')throw new AppError(422,'Time must be claimed by a draft invoice for the same project.');}if(previous?.data.invoiceId){if(previous.data.invoiceId!==data.invoiceId)throw new AppError(409,'Invoiced time entries cannot be unlinked.');for(const key of ['projectId','taskId','date','minutes','billable','hourlyRate','costRate','billableAmount','costAmount'])if(previous.data[key]!==data[key])throw new AppError(409,'Invoiced time entries are locked.');}}
  if(key==='invoices'){
    const p=await project(ctx,data.projectId);
    if(previous?.data.status==='void')throw new AppError(409,'Voided invoices are locked.');
    const paid=previous?.data.paid??0;
    if(previous?.data.status==='issued'){
      if(data.status!=='void')throw new AppError(409,'Issued invoices are locked; void and create a corrected invoice.');
      if(paid)throw new AppError(409,'An invoice with payments cannot be voided.');
      return {...previous.data,status:'void',outstanding:0};
    }
    const totals=invoiceTotals(data.items,data.discount);
    Object.assign(data,totals,{clientId:p.data.clientId,paid,outstanding:data.status==='void'?0:totals.total-paid});
  }
  if(key==='payments'){
    if(previous)throw new AppError(409,'Recorded payments cannot be edited.');
    const invoice=await ctx.get('invoices',data.invoiceId);
    if(invoice.data.status!=='issued')throw new AppError(422,'Payments require an issued invoice.');
    if(data.amount>invoice.data.outstanding)throw new AppError(422,'Payment exceeds the outstanding balance.');
    data.projectId=invoice.data.projectId;
    data.clientId=invoice.data.clientId;
    await ctx.tx.query(
      "UPDATE records SET data=jsonb_set(jsonb_set(data,'{paid}',to_jsonb($1::bigint)),'{outstanding}',to_jsonb($2::bigint)),version=version+1,updated_at=now() WHERE tenant_id=$3 AND product='projects' AND resource='invoices' AND id=$4",
      [invoice.data.paid+data.amount,invoice.data.outstanding-data.amount,ctx.user.tenantId,invoice.id]);
    await ctx.audit('projects.invoice.payment-recorded','invoices',invoice.id,{amount:data.amount});
  }
  if(key==='timers'&&data.stoppedAt&&(!previous||previous.data.userId!==ctx.user.id||previous.data.stoppedAt))throw new AppError(422,'Use Stop timer so elapsed time is recorded.');
  return data;
  },async afterSave(ctx:ServiceContext,r:EntityRecord,old?:EntityRecord){if(key==='tasks'&&r.data.status==='done'&&old?.data.status!=='done'&&r.data.recurrence!=='none'){const dueDate=nextRecurringDate(r.data.dueDate,r.data.recurrence);await ctx.create('tasks',{...r.data,name:r.data.name, status:'backlog',dueDate,completedAt:'',originTaskId:r.id,dependencies:[]});}if(key==='tasks'||key==='milestones'){const p=await ctx.get('projects',r.data.projectId);const tasks=(await ctx.list('tasks')).filter(t=>t.data.projectId===p.id);const progress=tasks.length?Math.round(tasks.filter(t=>t.data.status==='done').length/tasks.length*100):0;if(p.data.progress!==progress)await ctx.update('projects',p.id,{...p.data,progress});}},async beforeDelete(ctx:ServiceContext,r:EntityRecord){writer(ctx);if(key==='payments'||(key==='time-entries'&&r.data.invoiceId))throw new AppError(409,'Posted financial records cannot be deleted.');if(key==='projects'){for(const k of ['tasks','milestones','invoices','documents','time-entries','requests'])await linked(ctx,k,'projectId',r.id);}if(key==='invoices'&&r.data.status!=='draft')throw new AppError(409,'Only draft invoices can be deleted.');}}] as any)),
  async dashboard(ctx){const [projects,tasks,times,invoices,milestones]=await Promise.all(['projects','tasks','time-entries','invoices','milestones'].map(x=>ctx.list(x)));const active=projects.filter(p=>p.data.status==='active');const open=tasks.filter(t=>t.data.status!=='done');const billed=times.reduce((n,t)=>n+(t.data.billableAmount||0),0);return {metrics:[{label:'Active projects',value:active.length,detail:`${projects.length} total`},{label:'Open tasks',value:open.length,detail:`${tasks.filter(t=>t.data.status==='blocked').length} blocked`},{label:'Billable value',value:billed,format:'money'},{label:'Unpaid invoices',value:invoices.filter(i=>i.data.status==='issued').reduce((n,i)=>n+i.data.outstanding,0),format:'money'},{label:'Upcoming milestones',value:milestones.filter(m=>m.data.status!=='completed').length}],activity:open.sort((a,b)=>a.data.dueDate.localeCompare(b.data.dueDate)).slice(0,8)};},
  actions:{
    async 'project-board'(ctx,payload){const {projectId}=z.object({projectId:z.uuid()}).parse(payload);const p=await project(ctx,projectId);if(ctx.user.role==='client'&&(!p.data.portalEnabled||p.data.clientId!==ctx.user.clientId))throw new AppError(404,'Project not found.');const [tasks,milestones,docs]=await Promise.all([ctx.list('tasks'),ctx.list('milestones'),ctx.list('documents')]);return {project:p,tasks:tasks.filter(x=>x.data.projectId===p.id&&ctx.user.role!=='client'),milestones:milestones.filter(x=>x.data.projectId===p.id&&x.data.clientVisible),documents:docs.filter(x=>x.data.projectId===p.id&&x.data.clientVisible&&x.data.status==='approved').map(x=>({...x,data:{...x.data,content:x.data.content}}))};},
    async 'move-task'(ctx,payload){writer(ctx);const input=z.object({id:z.uuid(),status:z.enum(['backlog','in-progress','review','done','blocked']),version:z.number().int().positive()}).parse(payload);const task=await ctx.get('tasks',input.id);guardVersion(task,input.version);return ctx.update('tasks',task.id,{...task.data,status:input.status});},
    async 'start-timer'(ctx,payload){writer(ctx);const input=z.object({projectId:z.uuid(),taskId:z.union([z.uuid(),z.literal('')]).default(''),billable:z.boolean().default(true)}).parse(payload);if((await ctx.list('timers')).some(t=>t.data.userId===ctx.user.id&&!t.data.stoppedAt))throw new AppError(409,'Stop your running timer first.');const p=await project(ctx,input.projectId);if(input.taskId&&(await ctx.get('tasks',input.taskId)).data.projectId!==p.id)throw new AppError(422,'Task must belong to the selected project.');return ctx.create('timers',{name:'Running timer',...input,userId:ctx.user.id,clientId:p.data.clientId,startedAt:new Date().toISOString(),stoppedAt:''});},
    async 'stop-timer'(ctx,payload){writer(ctx);const input=z.object({id:z.uuid(),version:z.number().int().positive()}).parse(payload),t=await ctx.get('timers',input.id);guardVersion(t,input.version);if(t.data.userId!==ctx.user.id||t.data.stoppedAt)throw new AppError(403,'Only your running timer can be stopped.');const stoppedAt=new Date(),minutes=Math.max(1,Math.ceil((stoppedAt.getTime()-Date.parse(t.data.startedAt))/60000));await ctx.update('timers',t.id,{...t.data,stoppedAt:stoppedAt.toISOString()});const p=await project(ctx,t.data.projectId);return ctx.create('time-entries',{name:`Timer · ${new Date(t.data.startedAt).toLocaleString()}`,projectId:t.data.projectId,taskId:t.data.taskId,date:t.data.startedAt.slice(0,10),minutes,billable:t.data.billable,hourlyRate:p.data.hourlyRate,costRate:p.data.costRate});},
    async 'create-invoice-from-time'(ctx,payload){manager(ctx);const input=z.object({projectId:z.uuid(),name:z.string().trim().min(1).max(180),dueDate:z.iso.date()}).parse(payload);const p=await project(ctx,input.projectId);const locked=await ctx.tx.query<EntityRecord>("SELECT * FROM records WHERE tenant_id=$1 AND product='projects' AND resource='time-entries' AND data->>'projectId'=$2 AND data->>'billable'='true' AND COALESCE(data->>'invoiceId','')='' ORDER BY id FOR UPDATE",[ctx.user.tenantId,p.id]);const entries=locked.rows.filter(t=>t.data.billableAmount>0);if(!entries.length)throw new AppError(422,'No unbilled time entries found.');const amount=entries.reduce((n,t)=>n+t.data.billableAmount,0);const invoice=await ctx.create('invoices',{...input,status:'draft',clientId:p.data.clientId,items:[{description:`Project time (${entries.length} entries)`,quantity:1,unitPrice:amount,taxBps:0}],discount:0,paid:0});for(const entry of entries)await ctx.update('time-entries',entry.id,{...entry.data,invoiceId:invoice.id});return {...invoice,claimedEntries:entries.length};},
    async 'submit-client-request'(ctx,payload){if(ctx.user.role!=='client')throw new AppError(403,'Client portal access required.');const input=z.object({projectId:z.uuid(),name:z.string().trim().min(1).max(180),description:z.string().trim().min(1).max(12000),priority:z.enum(['low','normal','high']).default('normal')}).parse(payload);return ctx.create('requests',{...input,status:'new',response:'',clientId:ctx.user.clientId});},
    async 'submit-client-comment'(ctx,payload){if(ctx.user.role!=='client')throw new AppError(403,'Client portal access required.');const input=z.object({projectId:z.uuid(),taskId:z.union([z.uuid(),z.literal('')]).default(''),name:z.string().trim().min(1).max(4000)}).parse(payload);return ctx.create('comments',{...input,authorName:ctx.user.name,authorId:ctx.user.id,clientId:ctx.user.clientId});},
    async 'portal-overview'(ctx) {
      const { tenantId, clientId, role } = ctx.user;
      if(role!=='client'||!clientId)throw new AppError(403,'Client portal access required.');
      const projects=await ctx.tx.query<EntityRecord>(
        "SELECT * FROM records WHERE tenant_id=$1 AND product='projects' AND resource='projects' AND data->>'clientId'=$2 AND data->>'portalEnabled'='true'",
        [tenantId,clientId]);
      const children=async(projectId:string, resource:string):Promise<Array<Record<string,any>>> => {
        const result=await ctx.tx.query<EntityRecord>(
          "SELECT * FROM records WHERE tenant_id=$1 AND product='projects' AND resource=$2 AND data->>'projectId'=$3 AND data->>'clientId'=$4 ORDER BY created_at DESC",
          [tenantId,resource,projectId,clientId]);
        return result.rows.map(row=>({...row.data,createdAt:row.created_at}));
      };
      return Promise.all(projects.rows.map(async project=>{
        const [milestones,documents,requests,comments]=await Promise.all(
          ['milestones','documents','requests','comments'].map(resource=>children(project.id,resource)));
        const {name,status,progress,endDate}=project.data;
        return {id:project.id,name,status,progress,endDate,
          milestones:milestones.filter(item=>item.clientVisible).map(({name,dueDate,status,description})=>({name,dueDate,status,description})),
          documents:documents.filter(item=>item.clientVisible&&item.status==='approved').map(({name,kind,content})=>({name,kind,content})),
          requests:requests.map(({name,description,status,priority,response,createdAt})=>({name,description,status,priority,response,createdAt})),
          comments:comments.map(({name,authorName,createdAt})=>({name,authorName,createdAt}))
        };
      }));
    }
  },readActions:['project-board'],clientActions:['portal-overview','submit-client-request','submit-client-comment'],clientWriteResources:['requests','comments'],seed
};

