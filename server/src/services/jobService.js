// Scheduled jobs (run by node-cron in server.js, or `npm run jobs:run`, or an n8n
// "Execute Command"/HTTP step later). All plain SQL so they can move to n8n unchanged.
import config from '../config.js';
import { query } from '../db/pool.js';
import * as cache from './cacheService.js';

/**
 * Hourly: top 5 items by opens (item_tap) in the last 2 hours get is_popular = true,
 * provided they reach POPULAR_MIN_TAPS. Returns number of popular items set.
 */
export async function recalculatePopular() {
  const { rows } = await query(
    `WITH ranked AS (
       SELECT e.restaurant_id, e.item_id, count(*) AS taps,
              row_number() OVER (PARTITION BY e.restaurant_id ORDER BY count(*) DESC) AS rnk
       FROM events e
       WHERE e.event_type = 'item_tap' AND e.item_id IS NOT NULL AND e.created_at >= now() - interval '2 hours'
       GROUP BY e.restaurant_id, e.item_id
     ),
     winners AS (SELECT item_id FROM ranked WHERE rnk <= 5 AND taps >= $1),
     changed AS (
       UPDATE menu_items m SET is_popular = (m.id IN (SELECT item_id FROM winners))
       WHERE m.deleted_at IS NULL AND m.is_popular IS DISTINCT FROM (m.id IN (SELECT item_id FROM winners))
       RETURNING m.restaurant_id
     )
     SELECT DISTINCT restaurant_id FROM changed`,
    [config.popularMinTaps],
  );
  await Promise.all(rows.map((r) => cache.del(`menu:${r.restaurant_id}`)));
  const { rows: [{ n }] } = await query('SELECT count(*)::int AS n FROM menu_items WHERE is_popular');
  return n;
}

/**
 * Aggregates one local calendar day per restaurant (in each restaurant's timezone) into
 * daily_stats. `daysAgo` = 1 means yesterday. Upserts, so re-running is safe.
 */
export async function aggregateDailyStats(daysAgo = 1, restaurantId = null) {
  const { rowCount } = await query(
    `WITH target AS (
       SELECT r.id AS restaurant_id, r.timezone,
              ((now() AT TIME ZONE r.timezone)::date - $1::int) AS day
       FROM restaurants r WHERE ($2::uuid IS NULL OR r.id = $2::uuid)
     ),
     ev AS (
       SELECT t.restaurant_id, t.day, e.event_type, e.item_id, e.session_id, e.metadata,
              extract(hour FROM e.created_at AT TIME ZONE t.timezone)::int AS hour
       FROM target t
       JOIN events e ON e.restaurant_id = t.restaurant_id
        AND e.created_at >= (t.day::timestamp AT TIME ZONE t.timezone)
        AND e.created_at <  ((t.day + 1)::timestamp AT TIME ZONE t.timezone)
     )
     INSERT INTO daily_stats (restaurant_id, date, total_views, unique_sessions, top_items, peak_hours, suggestion_stats)
     SELECT t.restaurant_id, t.day,
       (SELECT count(*) FROM ev WHERE ev.restaurant_id = t.restaurant_id AND event_type = 'menu_view'),
       (SELECT count(DISTINCT session_id) FROM ev WHERE ev.restaurant_id = t.restaurant_id),
       coalesce((SELECT jsonb_agg(jsonb_build_object('item_id', item_id, 'views', views) ORDER BY views DESC)
                 FROM (SELECT item_id, count(*) AS views FROM ev
                       WHERE ev.restaurant_id = t.restaurant_id AND event_type = 'item_tap' AND item_id IS NOT NULL
                       GROUP BY item_id ORDER BY views DESC LIMIT 10) x), '[]'::jsonb),
       coalesce((SELECT jsonb_agg(jsonb_build_object('hour', hour, 'views', views) ORDER BY hour)
                 FROM (SELECT hour, count(*) AS views FROM ev
                       WHERE ev.restaurant_id = t.restaurant_id AND event_type = 'menu_view'
                       GROUP BY hour) h), '[]'::jsonb),
       (SELECT jsonb_build_object('shown', s.shown, 'tapped', s.tapped,
                 'rate', CASE WHEN s.shown > 0 THEN round(s.tapped::numeric / s.shown, 4) ELSE 0 END)
        FROM (SELECT count(*) FILTER (WHERE event_type = 'suggestion_shown') AS shown,
                     count(*) FILTER (WHERE event_type = 'suggestion_tapped') AS tapped
              FROM ev WHERE ev.restaurant_id = t.restaurant_id) s)
     FROM target t
     ON CONFLICT (restaurant_id, date) DO UPDATE SET
       total_views = EXCLUDED.total_views, unique_sessions = EXCLUDED.unique_sessions,
       top_items = EXCLUDED.top_items, peak_hours = EXCLUDED.peak_hours,
       suggestion_stats = EXCLUDED.suggestion_stats`,
    [daysAgo, restaurantId],
  );
  return rowCount;
}

/** Recompute the last N days (e.g. after seeding or downtime). */
export async function backfillDailyStats(days = 30, restaurantId = null) {
  for (let d = days; d >= 1; d -= 1) await aggregateDailyStats(d, restaurantId);
}
