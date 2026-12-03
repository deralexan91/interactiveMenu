// Local development PostgreSQL 17 (no install needed). Keeps running until Ctrl+C.
// Production uses Supabase: just point DATABASE_URL there and skip this script.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const here = path.dirname(fileURLToPath(import.meta.url));
const databaseDir = path.resolve(here, '../.data/pg');
const firstRun = !fs.existsSync(path.join(databaseDir, 'PG_VERSION'));

const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'menuia',
  port: 5433,
  persistent: true,
  autoRehydrateSymlinks: true,
  // Windows defaults to WIN1252, which breaks accents/ñ — force UTF-8.
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: () => {},
});

if (firstRun) {
  console.log('[db] initialising cluster in', databaseDir);
  await pg.initialise();
}
await pg.start();
try {
  await pg.createDatabase('menuia');
  console.log('[db] created database "menuia"');
} catch {
  // already exists
}
console.log('[db] PostgreSQL ready on postgresql://postgres:menuia@localhost:5433/menuia');

const shutdown = async () => {
  console.log('\n[db] stopping…');
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
setInterval(() => {}, 1 << 30);
