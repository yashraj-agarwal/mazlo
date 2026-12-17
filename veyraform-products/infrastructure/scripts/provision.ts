import { openDatabase } from '../../packages/database/index.js';
import { createOwner } from './accounts.js';

const db=await openDatabase();
try {
  const owner=await createOwner(db,{
    email:process.env.OWNER_EMAIL||'', password:process.env.OWNER_PASSWORD||'',
    name:process.env.OWNER_NAME||'', organization:process.env.OWNER_ORGANIZATION||''
  });
  console.log(`Owner account created. Organization ID: ${owner.tenantId}`);
} finally {
  await db.close();
}
