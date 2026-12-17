import { openDatabase, migrate } from '../../packages/database/index.js';
import { modules } from '../../packages/server/modules.js';
import { createOwner,seedModule } from './accounts.js';
import type { UserSession } from '../../packages/shared/types.js';

if (process.env.DEMO_MODE!=='true' || process.env.NODE_ENV==='production') throw new Error('Set DEMO_MODE=true in a local development environment to seed sample data.');
const password=process.env.DEMO_PASSWORD;
if (!password) throw new Error('Set DEMO_PASSWORD before running the demo seed.');
const db=await openDatabase();
try {
  await migrate(db);
  const email='admin@veyraform.demo';
  const results=await db.query<UserSession>(
    'SELECT u.id,m.tenant_id AS "tenantId",u.email,u.name,m.role FROM users u JOIN memberships m ON m.user_id=u.id JOIN organizations o ON o.id=m.tenant_id WHERE u.email=$1 AND o.demo=true',[email]);
  const user=results.rows[0] || await createOwner(db,{email,password,name:'Anaya Rao',organization:'Veyraform Demo',demo:true});
  for (const module of modules) {
    try { await seedModule(db,user,module); }
    catch (error) { throw new Error(`Cannot seed ${module.definition.name}.`,{cause:error}); }
    console.log(`Seeded ${module.definition.name}.`);
  }
  console.log(`Demo sign-in: ${email}. Use your configured DEMO_PASSWORD.`);
} finally {
  await db.close();
}
