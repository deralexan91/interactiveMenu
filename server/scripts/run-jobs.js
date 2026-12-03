// Manual job runner: node scripts/run-jobs.js [popular|daily|backfill N]
import pool from '../src/db/pool.js';
import { recalculatePopular, aggregateDailyStats, backfillDailyStats } from '../src/services/jobService.js';

const [job = 'all', arg] = process.argv.slice(2);
try {
  if (job === 'popular' || job === 'all') console.log('popular items:', await recalculatePopular());
  if (job === 'daily' || job === 'all') console.log('daily_stats rows (yesterday):', await aggregateDailyStats(1));
  if (job === 'backfill') {
    await backfillDailyStats(Number(arg) || 30);
    console.log(`daily_stats backfilled for ${Number(arg) || 30} days`);
  }
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
