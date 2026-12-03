// Restores a backup made by backup.js into an EMPTY, migrated database.
//   npm run db:migrate && npm run db:restore -- ../backups/2026-12-03-10-00
// Refuses to run if the database already has restaurants, so it can't mix data.
import fs from 'node:fs';
import path from 'node:path';
import pool, { withTransaction } from '../src/db/pool.js';

const TABLES = ['restaurants', 'admin_users', 'categories', 'menu_items', 'cross_sell_rules', 'events', 'daily_stats'];
const CHUNK = 5000;

async function restore(dir) {
  if (!dir || !fs.existsSync(dir)) throw new Error('Pass the backup folder: npm run db:restore -- <folder>');
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM restaurants');
  if (rows[0].n > 0) throw new Error('The database is not empty; restore only into a freshly migrated database');

  await withTransaction(async (client) => {
    for (const table of TABLES) {
      const data = JSON.parse(fs.readFileSync(path.join(dir, `${table}.json`), 'utf8'));
      for (let i = 0; i < data.length; i += CHUNK) {
        // json_populate_recordset maps JSON keys onto the table's own column types.
        await client.query(`INSERT INTO ${table} SELECT * FROM json_populate_recordset(NULL::${table}, $1::json)`, [
          JSON.stringify(data.slice(i, i + CHUNK)),
        ]);
      }
      console.log(`[restore] ${table}: ${data.length} rows`);
    }
  });
  console.log('[restore] done');
}

restore(process.argv[2] && path.resolve(process.argv[2]))
  .catch((err) => {
    console.error('[restore] failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
