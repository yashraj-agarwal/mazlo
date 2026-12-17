import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient, type Client } from '@libsql/client';

let connection: Promise<Client> | undefined;

async function connect() {
  const url = process.env.TURSO_DATABASE_URL || import.meta.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN || import.meta.env.TURSO_AUTH_TOKEN;
  if (!url && process.env.VERCEL === '1') throw new Error('Contact database is not configured');
  const directory = resolve(process.env.CONTACT_DATA_DIR || '.data');
  if (!url) mkdirSync(directory, { recursive: true });
  const client = createClient({ url: url || pathToFileURL(resolve(directory, 'contact.db')).href, authToken });
  try {
    await client.batch([
      `CREATE TABLE IF NOT EXISTS enquiries (
        id TEXT PRIMARY KEY NOT NULL, received_at TEXT NOT NULL, payload TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS call_bookings (
        starts_at TEXT PRIMARY KEY NOT NULL, id TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL, email TEXT NOT NULL, created_at TEXT NOT NULL
      )`,
    ], 'write');
    return client;
  } catch (error) {
    client.close();
    throw error;
  }
}

function database() {
  connection ??= connect().catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export async function saveEnquiry(id: string, fields: Record<string, string>) {
  const db = await database();
  await db.execute({
    sql: 'INSERT INTO enquiries (id, received_at, payload) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING',
    args: [id, new Date().toISOString(), JSON.stringify(fields)],
  });
}

export async function bookedSlots(first: string, last: string) {
  const db = await database();
  const result = await db.execute({
    sql: 'SELECT starts_at FROM call_bookings WHERE starts_at BETWEEN ? AND ?',
    args: [first, last],
  });
  return new Set(result.rows.map((row) => String(row.starts_at)));
}

export async function reserveCall(id: string, slot: string, name: string, email: string) {
  const db = await database();
  const result = await db.execute({
    sql: `INSERT INTO call_bookings (starts_at, id, name, email, created_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT DO NOTHING`,
    args: [slot, id, name, email, new Date().toISOString()],
  });
  if (result.rowsAffected === 1) return true;
  const existing = await db.execute({
    sql: 'SELECT 1 FROM call_bookings WHERE starts_at = ? AND id = ? AND name = ? AND email = ?',
    args: [slot, id, name, email],
  });
  return existing.rows.length === 1;
}
