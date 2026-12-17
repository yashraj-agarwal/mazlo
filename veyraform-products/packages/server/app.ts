import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { randomUUID, randomBytes, timingSafeEqual } from 'node:crypto';
import argon2 from 'argon2';
import { z, ZodError } from 'zod';
import path from 'node:path';
import { existsSync } from 'node:fs';
import type { Database, ProductModule, ServiceContext } from './contracts.js';
import type { EntityRecord, ResourceDefinition } from '../shared/types.js';
import { AppError } from './contracts.js';
import { installAuth, requireUser, requireWrite, requireAdmin } from '../auth/index.js';
import { tenantTransaction } from '../database/index.js';
import { createContext, deleteRecord } from './service.js';
import { exportData, parseImport, makePdf } from './transfer.js';
import { storeFile, loadFile, removeFile } from './files.js';
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:1}});
const authInput=z.object({email:z.email().max(254),password:z.string().min(12).max(256),name:z.string().min(2).max(100),organization:z.string().min(2).max(120)});
const uuid=z.uuid();
const jsonObject=z.record(z.string(),z.unknown());
function editableData(definition: ResourceDefinition, data: Record<string,unknown>) {
  return Object.fromEntries(definition.fields.filter(field=>!field.readOnly&&Object.hasOwn(data,field.key)).map(field=>[field.key,data[field.key]]));
}
const asyncRoute=(fn:(req:Request,res:Response)=>Promise<any>)=>(req:Request,res:Response,next:NextFunction)=>{Promise.resolve(fn(req,res)).catch(next);};
export function createApp(db: Database, modules: ProductModule[]) {
  const app=express(); app.disable('x-powered-by');
  const productId=modules.length===1 ? modules[0].definition.id : undefined;
  const cookieName=productId && productId!=='crm' ? `veyraform.${productId}.sid` : 'veyraform.sid';
  if(process.env.TRUST_PROXY==='1') app.set('trust proxy',1);
  app.use(helmet({contentSecurityPolicy:{directives:{'script-src':["'self'"],'img-src':["'self'",'data:','blob:'],'connect-src':["'self'"],'style-src':["'self'","'unsafe-inline'"]}}}));
  app.use('/api',rateLimit({windowMs:60000,limit:300,standardHeaders:'draft-8',legacyHeaders:false}));
  // Provider signatures must be checked against the untouched request body.
  const publicRouter=express.Router(); for(const module of modules) module.registerPublicRoutes?.(publicRouter,db);
  app.use('/webhooks',publicRouter);
  app.use(express.json({limit:'1mb'}));
  const passport=installAuth(app,db,cookieName);
  app.get('/api/health',asyncRoute(async(_req,res)=>{await db.query('SELECT 1'); res.json({status:'ok',products:modules.map(m=>m.definition.id)});}));
  app.get('/api/session',asyncRoute(async(req,res)=>{
    req.session.csrfToken ||= randomBytes(32).toString('hex');
    let organization=null; if(req.user) organization=(await db.query('SELECT id,name,settings,demo FROM organizations WHERE id=$1',[req.user.tenantId])).rows[0];
    res.set('Cache-Control','no-store').json({user:req.user || null,organization,csrfToken:req.session.csrfToken,signup:process.env.ALLOW_SIGNUP==='true' || process.env.NODE_ENV!=='production',demo:process.env.DEMO_MODE==='true'});
  }));
  app.use('/api',(req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(['GET','HEAD','OPTIONS'].includes(req.method)) return next();
    const token=req.get('X-CSRF-Token'), expected=req.session.csrfToken;
    if(!token || !expected || !/^[a-f0-9]{64}$/.test(token) || !timingSafeEqual(Buffer.from(token),Buffer.from(expected))) return next(new AppError(403,'Refresh this page and try again.','CSRF'));
    const origin=req.get('Origin');
    const port=process.env.PORT||'4100';
    const allowed=process.env.APP_ORIGIN ? [process.env.APP_ORIGIN] : [
      'http://localhost:5173','http://127.0.0.1:5173',`http://localhost:${port}`,`http://127.0.0.1:${port}`
    ];
    if(origin && !allowed.includes(origin)) return next(new AppError(403,'Request origin is not allowed.','ORIGIN'));
    next();
  });
  const authLimiter=rateLimit({windowMs:15*60*1000,limit:25,standardHeaders:'draft-8',legacyHeaders:false});
  app.post('/api/auth/login',authLimiter,(req,res,next)=>{
    if (!z.object({ email:z.email().max(254), password:z.string().min(1).max(256) }).safeParse(req.body).success) return next(new AppError(400,'Enter a valid email and password.'));
    passport.authenticate('local',(err:Error,user:Express.User|false)=>{
      if(err) return next(err); if(!user) return next(new AppError(401,'Email or password is incorrect.'));
      req.logIn(user,error=>{if(error) return next(error); req.session.csrfToken=randomBytes(32).toString('hex'); res.json({user,csrfToken:req.session.csrfToken});});
    })(req,res,next);
  });
  app.post('/api/auth/register',authLimiter,asyncRoute(async(req,res)=>{
    if(process.env.ALLOW_SIGNUP!=='true' && process.env.NODE_ENV==='production') throw new AppError(403,'Registration is disabled. Ask your administrator for access.');
    const input=authInput.parse(req.body),id=randomUUID(),tenantId=randomUUID();
    const hash=await argon2.hash(input.password,{type:argon2.argon2id});
    await db.transaction(async tx=>{
      await tx.query('INSERT INTO users(id,email,name,password_hash) VALUES($1,$2,$3,$4)',[id,input.email.toLowerCase(),input.name,hash]);
      await tx.query('INSERT INTO organizations(id,name,settings) VALUES($1,$2,$3)',[tenantId,input.organization,JSON.stringify({currency:'INR',timezone:'Asia/Kolkata',dateFormat:'DD MMM YYYY',language:'en',brandColor:'#3158d5'})]);
      await tx.query("INSERT INTO memberships(tenant_id,user_id,role) VALUES($1,$2,'admin')",[tenantId,id]);
    });
    const user={id,tenantId,email:input.email.toLowerCase(),name:input.name,role:'admin' as const};
    await new Promise<void>((resolve,reject)=>req.logIn(user,err=>err?reject(err):resolve()));
    req.session.csrfToken=randomBytes(32).toString('hex'); res.status(201).json({user,csrfToken:req.session.csrfToken});
  }));
  app.post('/api/auth/logout',asyncRoute(async(req,res)=>{await new Promise<void>((resolve,reject)=>req.session.destroy(err=>err?reject(err):resolve()));res.clearCookie(cookieName).json({ok:true});}));
  app.get('/api/settings',asyncRoute(async(req,res)=>{
    const user=requireUser(req); const org=(await db.query('SELECT name,settings,demo FROM organizations WHERE id=$1',[user.tenantId])).rows[0];
    res.json(org);
  }));
  app.patch('/api/settings',asyncRoute(async(req,res)=>{
    const user=requireUser(req); requireAdmin(user);
    const input=z.object({name:z.string().min(2).max(120),settings:z.object({currency:z.string().regex(/^[A-Z]{3}$/),timezone:z.string().max(100),dateFormat:z.enum(['DD MMM YYYY','YYYY-MM-DD','MM/DD/YYYY']),language:z.enum(['en']),brandColor:z.string().regex(/^#[0-9a-fA-F]{6}$/),email:z.union([z.email(),z.literal('')]).optional(),phone:z.string().max(40).optional(),address:z.string().max(1000).optional(),logoUrl:z.union([z.url().refine(v=>v.startsWith('https://')),z.literal('')]).optional(),notifications:z.boolean().optional()})}).parse(req.body);
    try {new Intl.DateTimeFormat('en',{timeZone:input.settings.timezone}); new Intl.NumberFormat('en',{style:'currency',currency:input.settings.currency});} catch {throw new AppError(400,'Choose a valid currency and time zone.');}
    await db.query('UPDATE organizations SET name=$1,settings=$2 WHERE id=$3',[input.name,JSON.stringify(input.settings),user.tenantId]); res.json(input);
  }));
  app.get('/api/team',asyncRoute(async(req,res)=>{
    const user=requireUser(req); requireAdmin(user);
    const r=await db.query('SELECT u.id,u.name,u.email,m.role,m.client_id AS "clientId" FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.tenant_id=$1 ORDER BY u.name',[user.tenantId]);res.json({rows:r.rows});
  }));
  app.post('/api/team',asyncRoute(async(req,res)=>{
    const user=requireUser(req); requireAdmin(user);
    const input=z.object({name:z.string().min(2).max(100),email:z.email(),password:z.string().min(12).max(256),role:z.enum(['admin','manager','member','viewer','client']),clientId:uuid.nullish()}).parse(req.body);
    if(input.role==='client' && !input.clientId) throw new AppError(400,'A client record is required for client access.');
    if(input.clientId) await tenantTransaction(db,user.tenantId,async tx=>{const r=await tx.query("SELECT id FROM records WHERE tenant_id=$1 AND id=$2 AND resource IN ('clients','customers','contacts')",[user.tenantId,input.clientId]);if(!r.rows.length) throw new AppError(400,'Client record not found in your organization.');});
    const id=randomUUID(),hash=await argon2.hash(input.password,{type:argon2.argon2id});
    await db.transaction(async tx=>{
      await tx.query('INSERT INTO users(id,email,name,password_hash) VALUES($1,$2,$3,$4)',[id,input.email.toLowerCase(),input.name,hash]);
      await tx.query('INSERT INTO memberships(tenant_id,user_id,role,client_id) VALUES($1,$2,$3,$4)',[user.tenantId,id,input.role,input.clientId||null]);
    });res.status(201).json({id,name:input.name,email:input.email,role:input.role});
  }));
  app.patch('/api/team/:id',asyncRoute(async(req,res)=>{
    const user=requireUser(req);requireAdmin(user); const id=uuid.parse(req.params.id);
    if(id===user.id) throw new AppError(409,'You cannot change your own role.');
    const {role}=z.object({role:z.enum(['admin','manager','member','viewer'])}).parse(req.body);
    const r=await db.query('UPDATE memberships SET role=$1,client_id=NULL WHERE tenant_id=$2 AND user_id=$3 RETURNING user_id',[role,user.tenantId,id]);if(!r.rows.length)throw new AppError(404,'User not found.');res.json({ok:true});
  }));
  app.get('/api/notifications',asyncRoute(async(req,res)=>{const user=requireUser(req);const result=await tenantTransaction(db,user.tenantId,tx=>tx.query('SELECT * FROM notifications WHERE tenant_id=$1 AND (user_id IS NULL OR user_id=$2) ORDER BY created_at DESC LIMIT 50',[user.tenantId,user.id]));res.json({rows:result.rows});}));
  app.post('/api/notifications/read',asyncRoute(async(req,res)=>{const user=requireUser(req);await tenantTransaction(db,user.tenantId,tx=>tx.query('UPDATE notifications SET read_at=now() WHERE tenant_id=$1 AND (user_id IS NULL OR user_id=$2)',[user.tenantId,user.id]));res.json({ok:true});}));
  for(const module of modules) {
    const base=`/api/${module.definition.id}`;
    const withContext=<T,>(req:Request,fn:(ctx:ServiceContext)=>Promise<T>,clientAction=false)=>{const user=requireUser(req);return tenantTransaction(db,user.tenantId,tx=>fn(createContext(tx,user,module,false,clientAction)));};
    const resource=(req:Request)=>{const def=module.definition.resources.find(x=>x.key===req.params.resource);if(!def)throw new AppError(404,'Resource not found.');return def;};
    const writable=(req:Request)=>{requireWrite(requireUser(req));const def=resource(req);if(def.readOnly)throw new AppError(403,'This ledger is maintained by business operations.');return def;};
    app.get(`${base}/dashboard`,asyncRoute(async(req,res)=>{res.json(await withContext(req,ctx=>module.dashboard(ctx)));}));
    app.get(`${base}/audit`,asyncRoute(async(req,res)=>{if(!['admin','manager'].includes(requireUser(req).role))throw new AppError(403,'Manager access required.');res.json(await withContext(req,async ctx=>({rows:(await ctx.tx.query('SELECT * FROM audit_logs WHERE tenant_id=$1 AND product=$2 ORDER BY created_at DESC LIMIT 100',[ctx.user.tenantId,module.definition.id])).rows})));}));
    app.post(`${base}/actions/:action`,asyncRoute(async(req,res)=>{
      const user=requireUser(req),action=String(req.params.action);
      const handler=module.actions && Object.hasOwn(module.actions,action) ? module.actions[action] : undefined;
      if(!handler)throw new AppError(404,'Action not found.');
      if(user.role==='client') {if(!module.clientActions?.includes(action))throw new AppError(403,'This action is not available to clients.');}
      else if(!module.readActions?.includes(action))requireWrite(user);
      res.json(await withContext(req,ctx=>handler(ctx,req.body),user.role==='client'));
    }));
    app.get(`${base}/:resource/export`,asyncRoute(async(req,res)=>{
      const def=resource(req),format=req.query.format==='xlsx'?'xlsx':'csv';
      const rows=await withContext(req,ctx=>ctx.list(def.key));
      res.type(format==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv').attachment(`${def.key}.${format}`).send(await exportData(def,rows,format));
    }));
    app.post(`${base}/:resource/import`,upload.single('file'),asyncRoute(async(req,res)=>{
      const def=writable(req);if(!req.file)throw new AppError(400,'Choose a CSV or Excel file.');
      const rows=await parseImport(req.file.buffer,req.file.originalname,def);
      const errors: {row:number;message:string}[]=[];
      rows.forEach((row,i)=>{const result=module.resources[def.key].schema.safeParse(row);if(!result.success)errors.push({row:i+2,message:result.error.issues.map(e=>`${e.path.join('.')}: ${e.message}`).join('; ')});});
      if(req.query.commit!=='true') {res.json({rows:rows.slice(0,20),total:rows.length,errors,notice:'Preview validates fields. Commit also checks duplicates, references and business rules atomically. Money columns use minor units.'});return;}
      if(errors.length)throw new AppError(400,`Import failed at row ${errors[0].row}: ${errors[0].message}`);
      await withContext(req,async ctx=>{
        for(let i=0;i<rows.length;i++){
          try{await ctx.create(def.key,rows[i]);}
          catch(error){throw new AppError(400,`Row ${i+2}: ${error instanceof AppError || error instanceof ZodError ? error.message : 'Record conflicts with stored data or a database rule.'}`);}
        }
        await ctx.tx.query('INSERT INTO notifications(id,tenant_id,user_id,title) VALUES($1,$2,$3,$4)',
          [randomUUID(),ctx.user.tenantId,ctx.user.id,`Imported ${rows.length} ${def.label.toLowerCase()} in ${module.definition.name}.`]);
      });
      res.status(201).json({imported:rows.length});
    }));
    app.get(`${base}/:resource/:id/pdf`,asyncRoute(async(req,res)=>{const def=resource(req),row=await withContext(req,ctx=>ctx.get(def.key,String(req.params.id)));res.type('application/pdf').attachment(`${def.key}-${row.id}.pdf`).send(await makePdf(module.definition.name,def,row));}));
    app.get(`${base}/:resource/:id/attachments`,asyncRoute(async(req,res)=>{const def=resource(req);res.json(await withContext(req,async ctx=>{const row=await ctx.get(def.key,String(req.params.id));return {rows:(await ctx.tx.query('SELECT id,name,mime,size,created_at FROM attachments WHERE tenant_id=$1 AND record_id=$2 ORDER BY created_at DESC',[ctx.user.tenantId,row.id])).rows};}));}));
    app.post(`${base}/:resource/:id/attachments`,upload.single('file'),asyncRoute(async(req,res)=>{
      const def=writable(req);if(!req.file)throw new AppError(400,'Choose a file.');
      await withContext(req,ctx=>ctx.get(def.key,String(req.params.id)));
      const file=req.file,key=await storeFile(file),id=randomUUID();
      try{await withContext(req,async ctx=>{await ctx.get(def.key,String(req.params.id));await ctx.tx.query('INSERT INTO attachments(id,tenant_id,record_id,name,mime,size,storage_key) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,ctx.user.tenantId,req.params.id,path.basename(file.originalname).slice(0,255),file.mimetype,file.size,key]);await ctx.audit('upload',def.key,String(req.params.id),{attachmentId:id});});}catch(error){await removeFile(key);throw error;}
      res.status(201).json({id,name:file.originalname});
    }));
    app.get(`${base}/:resource/:id/attachments/:fileId`,asyncRoute(async(req,res)=>{
      const def=resource(req);const file=await withContext(req,async ctx=>{await ctx.get(def.key,String(req.params.id));const r=await ctx.tx.query('SELECT * FROM attachments WHERE tenant_id=$1 AND record_id=$2 AND id=$3',[ctx.user.tenantId,req.params.id,uuid.parse(req.params.fileId)]);if(!r.rows.length)throw new AppError(404,'File not found.');return r.rows[0];});
      res.set('X-Content-Type-Options','nosniff').type(file.mime).attachment(file.name).send(await loadFile(file.storage_key));
    }));
    app.get(`${base}/:resource`,asyncRoute(async(req,res)=>{
      const def=resource(req);
      const query=z.object({
        q:z.string().max(200).default(''), status:z.string().max(100).default(''), sort:z.string().max(80).default('created_at'),
        direction:z.enum(['asc','desc']).default('desc'), page:z.coerce.number().int().min(1).max(100000).default(1),
        limit:z.coerce.number().int().min(1).max(200).default(25)
      }).parse(req.query);
      res.json(await withContext(req,async ({tx,user})=>{
        if(user.role==='client' && (!def.clientVisible || def.clientActionOnly)) throw new AppError(403,'This section is not available in the client portal.');
        const params=[user.tenantId,module.definition.id,def.key,query.q,query.status,def.statusField||'status',user.role==='client',user.clientId||null];
        const where="tenant_id=$1 AND product=$2 AND resource=$3 AND ($4::text='' OR strpos(lower(data::text),lower($4))>0) AND ($5::text='' OR data->>$6=$5) AND (NOT $7::boolean OR data->>'clientId'=$8)";
        const total=await tx.query<{total:number}>(`SELECT count(*)::int AS total FROM records WHERE ${where}`,params);
        const field=def.fields.find(field=>field.key===query.sort);
        const sort=field ? 'data->$9::text' : 'created_at';
        const rows=await tx.query<EntityRecord>(
          `SELECT * FROM records WHERE ${where} ORDER BY ${sort} ${query.direction} NULLS LAST,id LIMIT $${field?10:9} OFFSET $${field?11:10}`,
          [...params,...(field?[field.key]:[]),query.limit,(query.page-1)*query.limit]);
        return {rows:rows.rows,total:total.rows[0].total,page:query.page,limit:query.limit};
      }));
    }));
    app.get(`${base}/:resource/:id`,asyncRoute(async(req,res)=>{const def=resource(req);res.json(await withContext(req,ctx=>ctx.get(def.key,String(req.params.id))));}));
    app.post(`${base}/:resource`,asyncRoute(async(req,res)=>{const def=writable(req),data=editableData(def,jsonObject.parse(req.body.data));res.status(201).json(await withContext(req,ctx=>ctx.create(def.key,data)));}));
    app.patch(`${base}/:resource/:id`,asyncRoute(async(req,res)=>{
      const def=writable(req),input=z.object({data:jsonObject,version:z.number().int().positive()}).parse(req.body);
      res.json(await withContext(req,async ctx=>{const old=await ctx.get(def.key,String(req.params.id));if(old.version!==input.version)throw new AppError(409,'Another user changed this record. Reload and try again.','VERSION_CONFLICT');return ctx.update(def.key,old.id,editableData(def,input.data));}));
    }));
    app.delete(`${base}/:resource/:id`,asyncRoute(async(req,res)=>{const def=writable(req),version=z.coerce.number().int().positive().parse(req.query.version);await withContext(req,ctx=>deleteRecord(ctx,module,def.key,String(req.params.id),version));res.json({ok:true});}));
    app.post(`${base}/:resource/bulk`,asyncRoute(async(req,res)=>{
      const def=writable(req),input=z.object({operation:z.enum(['delete','update']),rows:z.array(z.object({id:uuid,version:z.number().int().positive()})).min(1).max(200),data:jsonObject.optional()}).parse(req.body);
      await withContext(req,async ctx=>{for(const row of input.rows){if(input.operation==='delete')await deleteRecord(ctx,module,def.key,row.id,row.version);else{const old=await ctx.get(def.key,row.id);if(old.version!==row.version)throw new AppError(409,'A selected record changed. Refresh and try again.');await ctx.update(def.key,row.id,editableData(def,input.data||{}));}}});res.json({updated:input.rows.length});
    }));
  }
  app.use('/api',(_req,_res,next)=>next(new AppError(404,'API route not found.')));
  const product=process.env.APP_PRODUCT||'crm',staticDir=path.resolve('dist/apps',product);
  if(existsSync(staticDir)){app.use(express.static(staticDir,{index:false}));app.get('/{*path}',(_req,res)=>res.sendFile(path.join(staticDir,'index.html')));}
  app.use((error:any,_req:Request,res:Response,_next:NextFunction)=>{
    let status=error instanceof AppError?error.status:500,message=error instanceof AppError?error.message:'Something went wrong. Please try again.',code=error.code||'INTERNAL_ERROR',fields:any;
    if(error instanceof ZodError){status=400;message='Please check the highlighted fields.';fields=Object.fromEntries(error.issues.map(e=>[e.path.join('.'),e.message]));code='VALIDATION';}
    if(['23505','23P01'].includes(error.code)){status=409;message='This conflicts with an existing record or reservation.';}
    if(['23503','23514','22P02','22003'].includes(error.code)){status=400;message='A linked record or value is invalid.';}
    if(error instanceof multer.MulterError){status=400;message=error.message;}
    if(status===500)console.error(error);
    res.status(status).json({error:{message,code,fields}});
  });
  return app;
}
