import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { openDatabase, migrate } from '../../packages/database/index.js';
import { createApp } from '../../packages/server/app.js';
import { seedModule } from '../../infrastructure/scripts/accounts.js';
import { AppError } from '../../packages/server/contracts.js';
import type { ServiceContext } from '../../packages/server/contracts.js';
import { productModule } from './server.js';

test('Connect demo seed creates inbox, message, template, and keyword-rule records', async () => {
  const previous=process.env.PGLITE_PATH; process.env.PGLITE_PATH='memory://';
  const db=await openDatabase();
  try {
    await migrate(db);
    const tenantId='d3000000-0000-4000-8000-000000000010',id='d3000000-0000-4000-8000-000000000011';
    await db.query("INSERT INTO organizations(id,name,demo) VALUES($1,'Connect seed',true)",[tenantId]);
    await db.query('INSERT INTO users(id,email,name,password_hash) VALUES($1,$2,$3,$4)',[id,'connect-seed@example.test','Connect Seed','test-hash']);
    await db.query("INSERT INTO memberships(tenant_id,user_id,role) VALUES($1,$2,'admin')",[tenantId,id]);
    await seedModule(db,{id,tenantId,email:'connect-seed@example.test',name:'Connect Seed',role:'admin'},productModule);
    const result=await db.query("SELECT resource,count(*)::int AS count FROM records WHERE tenant_id=$1 AND product='connect' GROUP BY resource",[tenantId]);
    const counts=Object.fromEntries(result.rows.map((row:any)=>[row.resource,row.count]));
    assert.deepEqual(counts,{conversations:3,messages:3,templates:2,'keyword-rules':2});
  } finally { await db.close(); if(previous===undefined)delete process.env.PGLITE_PATH;else process.env.PGLITE_PATH=previous; }
});

test('signed WhatsApp webhook accepts retries once and records one conversation', async () => {
  const priorPath=process.env.PGLITE_PATH, priorSecret=process.env.WHATSAPP_APP_SECRET;
  process.env.PGLITE_PATH='memory://'; process.env.WHATSAPP_APP_SECRET='integration-secret';
  const db=await openDatabase();
  try {
    await migrate(db);
    const tenant='d3000000-0000-4000-8000-000000000001';
    await db.query("INSERT INTO organizations(id,name) VALUES($1,'Webhook tenant')",[tenant]);
    await db.query('INSERT INTO connect_channels(tenant_id,phone_number_id,display_phone,verify_token) VALUES($1,$2,$3,$4)',[tenant,'phone-meta-1','+15550000000','verify-1']);
    const raw=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{value:{metadata:{phone_number_id:'phone-meta-1'},contacts:[{wa_id:'15551234567',profile:{name:'Test Customer'}}],messages:[{id:'wamid.integration.1',from:'15551234567',timestamp:String(Math.floor(Date.now()/1000)),type:'text',text:{body:'Hello Connect'}}]}}]}]});
    const signature=`sha256=${createHmac('sha256','integration-secret').update(Buffer.from(raw)).digest('hex')}`;
    const app=createApp(db,[productModule]);
    for(let attempt=0;attempt<2;attempt++) {
      const res=await request(app).post('/webhooks/whatsapp').set('Content-Type','application/json').set('X-Hub-Signature-256',signature).send(raw);
      assert.equal(res.status,200);
    }
    const messages=await db.query("SELECT id FROM records WHERE tenant_id=$1 AND product='connect' AND resource='messages'",[tenant]);
    const conversations=await db.query("SELECT id,data FROM records WHERE tenant_id=$1 AND product='connect' AND resource='conversations'",[tenant]);
    assert.equal(messages.rows.length,1); assert.equal(conversations.rows.length,1);
    assert.equal((conversations.rows[0] as any).data.lastMessage,'Hello Connect');
  } finally { await db.close(); if(priorPath===undefined) delete process.env.PGLITE_PATH; else process.env.PGLITE_PATH=priorPath; if(priorSecret===undefined) delete process.env.WHATSAPP_APP_SECRET; else process.env.WHATSAPP_APP_SECRET=priorSecret; }
});

test('live send rejects a phone number configuration mismatch before network I/O', async () => {
  const oldDemo=process.env.CONNECT_DEMO_MODE, oldToken=process.env.WHATSAPP_ACCESS_TOKEN, oldPhone=process.env.WHATSAPP_PHONE_NUMBER_ID;
  process.env.CONNECT_DEMO_MODE='false'; process.env.WHATSAPP_ACCESS_TOKEN='test-token'; process.env.WHATSAPP_PHONE_NUMBER_ID='phone-configured';
  const originalFetch=globalThis.fetch; let called=false;
  globalThis.fetch=(async()=>{called=true;throw new Error('unexpected network call');}) as typeof fetch;
  const conversation={id:'d3000000-0000-4000-8000-000000000002',data:{phone:'+15551234567'},version:1} as any;
  const ctx={user:{id:'user',tenantId:'tenant-a',role:'member',name:'Agent'},get:async()=>conversation,tx:{query:async()=>({rows:[{phone_number_id:'phone-other-tenant'}]})}} as unknown as ServiceContext;
  try {
    await assert.rejects(productModule.actions!['send-message'](ctx,{conversationId:conversation.id,text:'Hello'}),(error:any)=>error instanceof AppError&&error.status===403);
    assert.equal(called,false);
  } finally { globalThis.fetch=originalFetch; if(oldDemo===undefined)delete process.env.CONNECT_DEMO_MODE;else process.env.CONNECT_DEMO_MODE=oldDemo; if(oldToken===undefined)delete process.env.WHATSAPP_ACCESS_TOKEN;else process.env.WHATSAPP_ACCESS_TOKEN=oldToken; if(oldPhone===undefined)delete process.env.WHATSAPP_PHONE_NUMBER_ID;else process.env.WHATSAPP_PHONE_NUMBER_ID=oldPhone; }
});

test('n8n is disabled without server configuration and never accepts a caller URL', async () => {
  const oldUrl=process.env.N8N_WEBHOOK_URL, oldToken=process.env.N8N_WEBHOOK_TOKEN;
  delete process.env.N8N_WEBHOOK_URL; delete process.env.N8N_WEBHOOK_TOKEN;
  let creates=0, called=false;
  const originalFetch=globalThis.fetch; globalThis.fetch=(async()=>{called=true;throw new Error('unexpected network call');}) as typeof fetch;
  const ctx={user:{id:'user',tenantId:'tenant-a',role:'member',name:'Agent'},get:async()=>({id:'d3000000-0000-4000-8000-000000000003',data:{phone:'+15550000000',customerName:'Test',status:'open'}}),create:async()=>{creates++;return {}},tx:{query:async()=>({rows:[]})}} as unknown as ServiceContext;
  try {
    await assert.rejects(productModule.actions!['run-workflow'](ctx,{conversationId:'d3000000-0000-4000-8000-000000000003',event:'conversation.needs_followup',url:'https://attacker.invalid'}),(error:any)=>error instanceof AppError&&error.status===503);
    assert.equal(creates,0); assert.equal(called,false);
  } finally { globalThis.fetch=originalFetch; if(oldUrl===undefined)delete process.env.N8N_WEBHOOK_URL;else process.env.N8N_WEBHOOK_URL=oldUrl; if(oldToken===undefined)delete process.env.N8N_WEBHOOK_TOKEN;else process.env.N8N_WEBHOOK_TOKEN=oldToken; }
});

test('n8n HTTP failures are retained and retry is capped with a stable execution ID', async () => {
  const oldUrl=process.env.N8N_WEBHOOK_URL, oldToken=process.env.N8N_WEBHOOK_TOKEN, oldTenant=process.env.N8N_TENANT_ID;
  process.env.N8N_WEBHOOK_URL='https://n8n.example.test/webhook/connect'; process.env.N8N_WEBHOOK_TOKEN='test-n8n-token';
  const originalFetch=globalThis.fetch, statuses=[503,200], bodies:any[]=[], headers:any[]=[];
  globalThis.fetch=(async(_url:any,init:any)=>{bodies.push(JSON.parse(init.body));headers.push(init.headers);return new Response('{}',{status:statuses.shift()||200});}) as typeof fetch;
  const id='d3000000-0000-4000-8000-000000000004',tenant='d3000000-0000-4000-8000-000000000005';
  process.env.N8N_TENANT_ID=tenant;
  let exec:any={id,data:{event:'conversation.needs_followup',conversationId:'d3000000-0000-4000-8000-000000000006',payload:{phone:'+15550000000'},status:'pending',attempts:0},version:1};
  const ctx={user:{id:'user',tenantId:tenant,role:'member',name:'Agent'},get:async()=>exec,create:async(_resource:string,data:any)=>{exec={id,data,version:1};return exec;},update:async(_resource:string,_id:string,data:any)=>{exec={...exec,data,version:exec.version+1};return exec;},audit:async()=>{},tx:{query:async()=>({rows:[]})}} as unknown as ServiceContext;
  try {
    const failed=await productModule.actions!['run-workflow'](ctx,{conversationId:'d3000000-0000-4000-8000-000000000006',event:'conversation.needs_followup'}) as any;
    assert.equal(failed.data.status,'failed'); assert.equal(failed.data.attempts,1); assert.equal(failed.data.httpStatus,503);
    const delivered=await productModule.actions!['retry-workflow'](ctx,{id}) as any;
    assert.equal(delivered.data.status,'delivered'); assert.equal(delivered.data.attempts,2);
    assert.equal(bodies[0].tenantId,tenant); assert.equal(bodies[0].executionId,id); assert.equal(bodies[1].executionId,id);
    assert.equal(headers[0].Authorization,'Bearer test-n8n-token'); assert.equal(bodies[0].url,undefined);
  } finally { globalThis.fetch=originalFetch; if(oldUrl===undefined)delete process.env.N8N_WEBHOOK_URL;else process.env.N8N_WEBHOOK_URL=oldUrl; if(oldToken===undefined)delete process.env.N8N_WEBHOOK_TOKEN;else process.env.N8N_WEBHOOK_TOKEN=oldToken; if(oldTenant===undefined)delete process.env.N8N_TENANT_ID;else process.env.N8N_TENANT_ID=oldTenant; }
});

test('n8n tenant binding mismatch blocks delivery before recording or network I/O', async () => {
  const oldUrl=process.env.N8N_WEBHOOK_URL, oldTenant=process.env.N8N_TENANT_ID;
  process.env.N8N_WEBHOOK_URL='https://n8n.example.test/webhook/connect'; process.env.N8N_TENANT_ID='another-tenant';
  const originalFetch=globalThis.fetch; let creates=0,called=false;
  globalThis.fetch=(async()=>{called=true;throw new Error('unexpected network call');}) as typeof fetch;
  const ctx={user:{id:'user',tenantId:'tenant-a',role:'member',name:'Agent'},get:async()=>({id:'d3000000-0000-4000-8000-000000000003',data:{phone:'+15550000000',customerName:'Test',status:'open'}}),create:async()=>{creates++;return {}},tx:{query:async()=>({rows:[]})}} as unknown as ServiceContext;
  try {
    await assert.rejects(productModule.actions!['run-workflow'](ctx,{conversationId:'d3000000-0000-4000-8000-000000000003',event:'conversation.needs_followup'}),(error:any)=>error instanceof AppError&&error.status===403);
    assert.equal(creates,0); assert.equal(called,false);
  } finally { globalThis.fetch=originalFetch; if(oldUrl===undefined)delete process.env.N8N_WEBHOOK_URL;else process.env.N8N_WEBHOOK_URL=oldUrl; if(oldTenant===undefined)delete process.env.N8N_TENANT_ID;else process.env.N8N_TENANT_ID=oldTenant; }
});
