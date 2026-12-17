import passport from 'passport';
import { Strategy } from 'passport-local';
import session, { Store } from 'express-session';
import argon2 from 'argon2';
import type { Express, Request } from 'express';
import type { Database } from '../server/contracts.js';
import { AppError } from '../server/contracts.js';
import type { UserSession } from '../shared/types.js';
declare global { namespace Express { interface User extends UserSession {} } }
declare module 'express-session' { interface SessionData { csrfToken?: string; } }
class PgSessionStore extends Store {
  constructor(private db: Database) { super(); }
  get(sid: string, cb: (err?: any, session?: any) => void) {
    this.db.query('SELECT data FROM sessions WHERE sid=$1 AND expires_at>now()', [sid]).then(r => cb(null,r.rows[0]?.data || null),cb);
  }
  set(sid: string, value: session.SessionData, cb = (_?: any) => {}) {
    this.db.query('INSERT INTO sessions(sid,data,expires_at) VALUES($1,$2,$3) ON CONFLICT(sid) DO UPDATE SET data=$2,expires_at=$3', [sid,JSON.stringify(value),value.cookie.expires || new Date(Date.now()+86400000)]).then(()=>cb(),cb);
  }
  destroy(sid: string, cb = (_?: any) => {}) { this.db.query('DELETE FROM sessions WHERE sid=$1',[sid]).then(()=>cb(),cb); }
  touch(sid: string, value: session.SessionData, cb = (_?: any) => {}) {
    this.db.query('UPDATE sessions SET expires_at=$1 WHERE sid=$2 AND expires_at>now()',[value.cookie.expires || new Date(Date.now()+86400000),sid]).then(()=>cb(),cb);
  }
}
export function installAuth(app: Express, db: Database, cookieName = 'veyraform.sid') {
  const production = process.env.NODE_ENV === 'production';
  const secret = process.env.SESSION_SECRET;
  if (production && (!secret || secret.length < 32)) throw new Error('Set SESSION_SECRET to at least 32 random characters.');
  const auth = new passport.Passport();
  auth.use(new Strategy({usernameField:'email'},async (email,password,done) => {
    try {
      const result = await db.query('SELECT id,password_hash FROM users WHERE email=$1',[email.trim().toLowerCase()]);
      if (!result.rows[0] || !await argon2.verify(result.rows[0].password_hash,password)) return done(null,false,{message:'Email or password is incorrect.'});
      const member = await getMembership(db,result.rows[0].id);
      done(null,member || false);
    } catch (error) { done(error); }
  }));
  auth.serializeUser((user,done) => done(null,{id:user.id,tenantId:user.tenantId}));
  auth.deserializeUser(async (stored: {id:string;tenantId:string},done) => {
    try { done(null,await getMembership(db,stored.id,stored.tenantId) || false); } catch(error) { done(error); }
  });
  app.use(session({ name:cookieName, secret: secret || 'local-development-only-replace-before-deployment', store:new PgSessionStore(db), resave:false, saveUninitialized:false,
    cookie:{httpOnly:true,sameSite:'lax',secure:production,maxAge:86400000} }));
  app.use(auth.initialize()); app.use(auth.session());
  return auth;
}
async function getMembership(db: Database, id: string, tenantId?: string): Promise<UserSession | undefined> {
  const r = await db.query('SELECT u.id,u.name,u.email,m.tenant_id AS "tenantId",m.role,m.client_id AS "clientId" FROM users u JOIN memberships m ON m.user_id=u.id WHERE u.id=$1 AND ($2::uuid IS NULL OR m.tenant_id=$2) ORDER BY m.tenant_id LIMIT 1',[id,tenantId || null]);
  return r.rows[0];
}
export function requireUser(req: Request): UserSession { if (!req.user) throw new AppError(401,'Sign in to continue.','UNAUTHENTICATED'); return req.user; }
export function requireWrite(user: UserSession) { if (!['admin','manager','member'].includes(user.role)) throw new AppError(403,'Your role has read-only access.','FORBIDDEN'); }
export function requireAdmin(user: UserSession) { if (user.role !== 'admin') throw new AppError(403,'An administrator is required.','FORBIDDEN'); }
