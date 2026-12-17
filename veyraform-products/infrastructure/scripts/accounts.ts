import { randomUUID } from 'node:crypto';
import argon2 from 'argon2';
import { z } from 'zod';
import type { Database, ProductModule } from '../../packages/server/contracts.js';
import type { UserSession } from '../../packages/shared/types.js';
import { tenantTransaction } from '../../packages/database/index.js';
import { createContext } from '../../packages/server/service.js';

export async function createOwner(db: Database, input: {email:string;password:string;name:string;organization:string;demo?:boolean}) {
  const profile = z.object({
    email:z.email().max(254), password:z.string().min(12).max(256),
    name:z.string().trim().min(2).max(100), organization:z.string().trim().min(2).max(120), demo:z.boolean().optional()
  }).parse(input);
  const user: UserSession = {id:randomUUID(),tenantId:randomUUID(),email:profile.email.toLowerCase(),name:profile.name,role:'admin'};
  const hash = await argon2.hash(profile.password,{type:argon2.argon2id});
  await db.transaction(async tx => {
    await tx.query('INSERT INTO organizations(id,name,settings,demo) VALUES($1,$2,$3,$4)',
      [user.tenantId,profile.organization,JSON.stringify({currency:'INR',timezone:'Asia/Kolkata',dateFormat:'DD MMM YYYY',language:'en'}),profile.demo||false]);
    await tx.query('INSERT INTO users(id,email,name,password_hash) VALUES($1,$2,$3,$4)',[user.id,user.email,user.name,hash]);
    await tx.query("INSERT INTO memberships(tenant_id,user_id,role) VALUES($1,$2,'admin')",[user.tenantId,user.id]);
  });
  return user;
}

export async function seedModule(db:Database, user:UserSession, module:ProductModule) {
  return tenantTransaction(db,user.tenantId,async tx => {
    const ctx=createContext(tx,user,module,true);
    for (const [resource, entries] of Object.entries(module.seed||{})) {
      for (const entry of entries) {
        if (entry._id) {
          const exists=await tx.query('SELECT 1 FROM records WHERE tenant_id=$1 AND id=$2 AND product=$3 AND resource=$4',
            [user.tenantId,entry._id,module.definition.id,resource]);
          if (exists.rows.length) continue;
        }
        await ctx.create(resource,entry);
      }
    }
  });
}
