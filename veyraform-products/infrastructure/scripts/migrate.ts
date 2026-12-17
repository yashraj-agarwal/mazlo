import { openDatabase, migrate } from '../../packages/database/index.js';
const db = await openDatabase(process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL);
try {
  await migrate(db);
  console.log('Database migrations applied.');
} finally {
  await db.close();
}
