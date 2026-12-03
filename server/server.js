import cron from 'node-cron';
import config from './src/config.js';
import pool from './src/db/pool.js';
import { createApp } from './src/app.js';
import { initCache, closeCache } from './src/services/cacheService.js';
import { recalculatePopular, aggregateDailyStats } from './src/services/jobService.js';

await initCache();

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`[api] MenuIA API listening on http://localhost:${config.port} (${config.isProd ? 'production' : 'development'})`);
});

function schedule(name, expression, fn) {
  cron.schedule(expression, async () => {
    try {
      console.log(`[jobs] ${name}:`, await fn());
    } catch (err) {
      console.error(`[jobs] ${name} failed:`, err.message);
    }
  }, { timezone: 'America/Bogota' });
}

if (config.enableJobs) {
  schedule('popular', '5 * * * *', recalculatePopular); // every hour at :05
  schedule('daily_stats', '15 0 * * *', () => aggregateDailyStats(1)); // 00:15 Bogotá, yesterday
  // Also re-run yesterday at 06:15 in case the server slept through midnight (Render free tier).
  schedule('daily_stats_retry', '15 6 * * *', () => aggregateDailyStats(1));
  console.log('[jobs] scheduled: popular (hourly), daily_stats (nightly)');
}

async function shutdown() {
  server.close();
  await closeCache();
  await pool.end();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
