// Exports every table to backups/<date>/<table>.json (no pg_dump needed).
// The Supabase free plan has no automatic backups: run this weekly against production.
//   npm run db:backup                  → uses DATABASE_URL from server/.env
//   npm run db:backup -- ../my-folder  → custom output folder
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from '../src/db/pool.js';

// Parents before children, so restore.js can insert in this order.
const TABLES = ['restaurants', 'admin_users', 'categories', 'menu_items', 'cross_sell_rules', 'events', 'daily_stats', 'schema_migrations'];

const here = path.dirname(fileURLToPath(import.meta.url));
const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
const outDir = path.resolve(process.argv[2] || path.join(here, '../../backups', stamp));

async function backup() {
  fs.mkdirSync(outDir, { recursive: true });
  for (const table of TABLES) {
    const { rows } = await pool.query(`SELECT COALESCE(json_agg(t), '[]'::json) AS data FROM ${table} t`);
    fs.writeFileSync(path.join(outDir, `${table}.json`), JSON.stringify(rows[0].data));
    console.log(`[backup] ${table}: ${rows[0].data.length} rows`);
  }
  console.log(`[backup] saved to ${outDir}`);
}

backup()
  .catch((err) => {
    console.error('[backup] failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
