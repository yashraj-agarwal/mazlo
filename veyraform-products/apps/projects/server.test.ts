import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import { openDatabase,migrate } from '../../packages/database/index.js';
import { createApp } from '../../packages/server/app.js';
import { createOwner,seedModule } from '../../infrastructure/scripts/accounts.js';
import { productModule } from './server.js';

test('project dashboard and client portal expose only scoped approved records',async t=>{
 process.env.PGLITE_PATH='memory://';const db=await openDatabase();t.after(()=>db.close());await migrate(db);const app=createApp(db,[productModule]);const password='ProjectsTestPass123!';
 const owner=await createOwner(db,{email:'projects-owner@example.test',password,name:'Project Owner',organization:'Projects Test'});await seedModule(db,owner,productModule);
 const login=async(email:string)=>{const client=supertest.agent(app);const init=await client.get('/api/session').expect(200);const response=await client.post('/api/auth/login').set('X-CSRF-Token',init.body.csrfToken).send({email,password}).expect(200);return {client,csrf:response.body.csrfToken};};
 const admin=await login(owner.email);const clientId='d1000000-0000-4000-8000-000000000001';await admin.client.post('/api/team').set('X-CSRF-Token',admin.csrf).send({name:'Northstar Client',email:'northstar-user@example.test',password,role:'client',clientId}).expect(201);
 const client=await login('northstar-user@example.test');const dashboard=await admin.client.get('/api/projects/dashboard').expect(200);assert.ok(dashboard.body.metrics.some((m:any)=>m.label==='Active projects'));
 const overview=await client.client.post('/api/projects/actions/portal-overview').set('X-CSRF-Token',client.csrf).send({}).expect(200);assert.equal(overview.body.length,1);assert.equal(overview.body[0].name,'Northstar client portal');assert.equal(overview.body[0].milestones.length,2);assert.equal(overview.body[0].documents.length,1);assert.equal('budget' in overview.body[0],false);
 const created=await client.client.post('/api/projects/actions/submit-client-request').set('X-CSRF-Token',client.csrf).send({projectId:'d1000000-0000-4000-8000-000000000010',name:'Copy review',description:'Please review the copy on the home page.'}).expect(200);assert.equal(created.body.data.clientId,clientId);
 await client.client.post('/api/projects/actions/submit-client-comment').set('X-CSRF-Token',client.csrf).send({projectId:'d1000000-0000-4000-8000-000000000010',name:'Thanks for the milestone update.'}).expect(200);
 const refreshedPortal=await client.client.post('/api/projects/actions/portal-overview').set('X-CSRF-Token',client.csrf).send({}).expect(200);assert.equal(refreshedPortal.body[0].comments[0].name,'Thanks for the milestone update.');
 await client.client.get('/api/projects/requests').expect(403);await client.client.patch(`/api/projects/requests/${created.body.id}`).set('X-CSRF-Token',client.csrf).send({data:{status:'resolved'},version:created.body.version}).expect(403);
 const moved=await admin.client.post('/api/projects/actions/move-task').set('X-CSRF-Token',admin.csrf).send({id:'d1000000-0000-4000-8000-000000000021',status:'review',version:1}).expect(200);assert.equal(moved.body.data.status,'review');
 await admin.client.post('/api/projects/actions/create-invoice-from-time').set('X-CSRF-Token',admin.csrf).send({projectId:'d1000000-0000-4000-8000-000000000010',name:'NS-2026-002',dueDate:new Date(Date.now()+10*86400000).toISOString().slice(0,10)}).expect(200);
 const claimed=await admin.client.get('/api/projects/time-entries').expect(200);assert.ok(claimed.body.rows[0].data.invoiceId);await admin.client.post('/api/projects/actions/create-invoice-from-time').set('X-CSRF-Token',admin.csrf).send({projectId:'d1000000-0000-4000-8000-000000000010',name:'NS-2026-003',dueDate:new Date(Date.now()+10*86400000).toISOString().slice(0,10)}).expect(422);
 const started=await admin.client.post('/api/projects/actions/start-timer').set('X-CSRF-Token',admin.csrf)
   .send({projectId:'d1000000-0000-4000-8000-000000000010'}).expect(200);
 const time=await admin.client.post('/api/projects/actions/stop-timer').set('X-CSRF-Token',admin.csrf)
   .send({id:started.body.id,version:started.body.version}).expect(200);
 assert.equal(time.body.data.minutes,1);
 const issued=await admin.client.post('/api/projects/invoices').set('X-CSRF-Token',admin.csrf)
   .send({data:{projectId:'d1000000-0000-4000-8000-000000000010',name:'Payment integration invoice',status:'issued',dueDate:'2090-01-01',
     items:[{description:'Implementation',quantity:1,unitPrice:50000}]}}).expect(201);
 const receipt=await admin.client.post('/api/projects/payments').set('X-CSRF-Token',admin.csrf)
   .send({data:{invoiceId:issued.body.id,name:'Payment posted',amount:20000,date:'2089-01-01',method:'bank-transfer'}}).expect(201);
 assert.equal((await admin.client.get('/api/projects/invoices/'+issued.body.id).expect(200)).body.data.outstanding,30000);
 await admin.client.delete('/api/projects/payments/'+receipt.body.id+'?version=1').set('X-CSRF-Token',admin.csrf).expect(409);
});
