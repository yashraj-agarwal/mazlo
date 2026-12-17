import 'dotenv/config';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import pg from 'pg';
import { readdir, readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { Database, Tx, QueryResult } from '../server/contracts.js';
export async function openDatabase(url = process.env.DATABASE_URL): Promise<Database> {
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 12, connectionTimeoutMillis: 10000 });
    return { query: async <T>(sql: string, params?: any[]): Promise<QueryResult<T>> => {
      const result=await pool.query(sql,params);
      return {rows:result.rows as T[],rowCount:result.rowCount};
    }, async transaction(fn) {
      const client = await pool.connect();
      try { await client.query('BEGIN'); const result = await fn(client); await client.query('COMMIT'); return result; }
      catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
    }, close: () => pool.end() };
  }
  if (process.env.NODE_ENV === 'production') throw new Error('DATABASE_URL is required in production.');
  const location = process.env.PGLITE_PATH || '.data/postgres';
  if (location !== 'memory://') await mkdir(path.dirname(location), { recursive: true });
  const embedded = new PGlite(location, { extensions: { btree_gist } });
  await embedded.waitReady;
  const query = async <T = any>(sql: string, params?: any[]) => {
    const result = await embedded.query<T>(sql, params); return { rows: result.rows, rowCount: result.affectedRows };
  };
  return { query, transaction: fn => embedded.transaction(async raw => fn({ query: async <T = any>(sql: string, params?: any[]) => {
    const result = await raw.query<T>(sql, params); return { rows: result.rows, rowCount: result.affectedRows };
  } })), close: () => embedded.close() };
}
export async function migrate(db: Database) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const dirs = ['packages/database/migrations', ...['crm','connect','business-os','projects','rental-os'].map(id => `apps/${id}/migrations`)];
  for (const dir of dirs) {
    let files: string[]; try { files = (await readdir(dir)).filter(x => x.endsWith('.sql')).sort(); } catch { continue; }
    for (const file of files) {
      const name = `${dir}/${file}`;
      if ((await db.query('SELECT name FROM schema_migrations WHERE name=$1', [name])).rows.length) continue;
      const sql = await readFile(name, 'utf8');
      await db.transaction(async tx => { // PGlite prepared queries accept one statement: execute SQL as a DO block.
        await tx.query(`DO $migration$ BEGIN ${sql} END $migration$`);
        await tx.query('INSERT INTO schema_migrations(name) VALUES($1)', [name]);
      });
    }
  }
}
export async function tenantTransaction<T>(db: Database, tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async tx => {
    await tx.query("SELECT set_config('app.tenant_id',$1,true)", [tenantId]);
    await tx.query('SET LOCAL ROLE veyraform_tenant');
    return fn(tx);
  });
}
