import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import { openDatabase, migrate, tenantTransaction } from '../packages/database/index.js';
import { createApp } from '../packages/server/app.js';
import { productModule as crm } from '../apps/crm/server.js';
import { createOwner, seedModule } from '../infrastructure/scripts/accounts.js';

test('Workspace API authenticates, enforces tenant and role boundaries, and persists writes', async t => {
  process.env.PGLITE_PATH='memory://';
  const database=await openDatabase();
  t.after(()=>database.close());
  await migrate(database);
  const app=createApp(database,[crm]);
  const password='OnlyForTests1234!';
  const alpha=await createOwner(database,{email:'alpha@example.test',password,name:'Alpha owner',organization:'Alpha'});
  const beta=await createOwner(database,{email:'beta@example.test',password,name:'Beta owner',organization:'Beta'});
  await seedModule(database,alpha,crm);
  const login=async (email:string) => {
    const client=supertest.agent(app);
    const anonymous=await client.get('/api/session').expect(200);
    const response=await client.post('/api/auth/login').set('X-CSRF-Token',anonymous.body.csrfToken).send({email,password}).expect(200);
    return {client,csrf:response.body.csrfToken};
  };
  await supertest(app).get('/api/crm/leads').expect(401);
  const internal=await login(alpha.email), outsider=await login(beta.email);
  const resource='/api/crm/companies';
  const initial=await internal.client.get(resource).expect(200);
  assert.ok(initial.body.total>0);
  assert.equal((await outsider.client.get(resource).expect(200)).body.total,0);
  await outsider.client.get(resource+'/'+initial.body.rows[0].id).expect(404);
  // RLS also protects direct product SQL that omits its tenant predicate.
  assert.equal((await tenantTransaction(database,beta.tenantId,tx=>tx.query('SELECT id FROM records'))).rows.length,0);
  await internal.client.post(resource).send({data:{name:'Untrusted'}}).expect(403);
  const created=await internal.client.post(resource).set('X-CSRF-Token',internal.csrf)
    .send({data:{name:'Verifiable Tooling'}}).expect(201);
  const row=created.body, url=resource+'/'+row.id;
  const search=await internal.client.get(resource).query({q:'verifiable',sort:'name',direction:'asc'}).expect(200);
  assert.deepEqual(search.body.rows.map((r:{id:string})=>r.id),[row.id]);
  await internal.client.patch(url).set('X-CSRF-Token',internal.csrf).send({data:{name:'Updated Tooling'},version:row.version}).expect(200);
  await internal.client.patch(url).set('X-CSRF-Token',internal.csrf).send({data:{name:'Stale write'},version:row.version}).expect(409);
  assert.equal((await internal.client.get(url).expect(200)).body.data.name,'Updated Tooling');
  const pdf=await internal.client.get(url+'/pdf').expect(200);
  assert.equal(pdf.body.subarray(0,5).toString(),'%PDF-');
  const attached=await internal.client.post(url+'/attachments').set('X-CSRF-Token',internal.csrf)
    .attach('file',Buffer.from('test content'),{filename:'note.txt',contentType:'text/plain'}).expect(201);
  await outsider.client.get(url+'/attachments/'+attached.body.id).expect(404);
  await internal.client.get(url+'/attachments/'+attached.body.id).expect(200,'test content');
  const csv=await internal.client.get(resource+'/export').expect(200);
  assert.match(csv.text,/Updated Tooling/);
  const sheet=await internal.client.get(resource+'/export?format=xlsx').expect(200);
  assert.equal(sheet.headers['content-type'],'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const imported=await internal.client.post(resource+'/import').set('X-CSRF-Token',internal.csrf)
    .attach('file',Buffer.from('name\nImported Company\n'),{filename:'companies.csv'}).expect(200);
  assert.equal(imported.body.total,1);
  assert.equal(imported.body.errors.length,0);
  await internal.client.post(resource+'/import?commit=true').set('X-CSRF-Token',internal.csrf)
    .attach('file',Buffer.from('name\nImported Company\n'),{filename:'companies.csv'}).expect(201);
  assert.equal((await internal.client.get(resource).query({q:'Imported Company'}).expect(200)).body.total,1);
  await internal.client.post('/api/team').set('X-CSRF-Token',internal.csrf)
    .send({name:'Read only',email:'view@example.test',password,role:'viewer'}).expect(201);
  const viewer=await login('view@example.test');
  await viewer.client.get(url).expect(200);
  await viewer.client.patch(url).set('X-CSRF-Token',viewer.csrf).send({data:{name:'Forbidden'},version:2}).expect(403);
  await viewer.client.get('/api/team').expect(403);
  await internal.client.delete(url+'?version=2').set('X-CSRF-Token',internal.csrf).expect(200);
  await internal.client.get(url).expect(404);
  await internal.client.post('/api/auth/logout').set('X-CSRF-Token',internal.csrf).expect(200);
  await internal.client.get(resource).expect(401);
});
