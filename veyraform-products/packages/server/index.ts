import 'dotenv/config';
import { openDatabase, migrate } from '../database/index.js';
import { createApp } from './app.js';
import { modules } from './modules.js';

const id = process.env.APP_PRODUCT || 'crm';
const module = modules.find(entry => entry.definition.id === id);
if (!module) throw new Error('Unknown APP_PRODUCT.');
const database = await openDatabase();
if (process.env.NODE_ENV !== 'production') await migrate(database);
if (process.env.NODE_ENV === 'production' && !process.env.APP_ORIGIN) throw new Error('APP_ORIGIN is required.');
const port = Number(process.env.PORT || 4100);
const host = process.env.HOST || '127.0.0.1';
const server = createApp(database, [module]).listen(port, host, () => {
  console.log(`${module.definition.name} listening at http://${host}:${port}`);
});
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => server.close(() => void database.close()));
}
