// Owner analytics. Date ranges are local calendar days in the restaurant's timezone.
// Trends read the pre-aggregated daily_stats (plus today live); breakdowns that need
// every item or rule (bottom items, per-rule conversion) query raw events — indexed by
// (restaurant_id, event_type, created_at), which is fast at MVP volumes.
import { query } from '../db/pool.js';
import { badRequest } from '../utils/validators.js';

const DAY_MS = 86_400_000;
const isoDay = (d) => d.toISOString().slice(0, 10);

async function restaurantTz(restaurantId) {
  const { rows: [r] } = await query('SELECT timezone FROM restaurants WHERE id = $1', [restaurantId]);
  return r?.timezone || 'America/Bogota';
}

function localToday(tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** period: today | 7d | 30d | 90d | custom (+from, to as YYYY-MM-DD). Returns inclusive local dates. */
export async function resolveRange(restaurantId, { period = '7d', from, to } = {}) {
  const tz = await restaurantTz(restaurantId);
  const today = localToday(tz);
  const back = (n) => isoDay(new Date(Date.parse(today) - n * DAY_MS));
  let range;
  if (period === 'today') range = { from: today, to: today };
  else if (/^\d+d$/.test(period) && Number.parseInt(period, 10) <= 366) range = { from: back(Number.parseInt(period, 10) - 1), to: today };
  else if (period === 'custom') {
    const re = /^\d{4}-\d{2}-\d{2}$/;
    if (!re.test(from || '') || !re.test(to || '') || from > to) throw badRequest('Rango de fechas inválido');
    if ((Date.parse(to) - Date.parse(from)) / DAY_MS > 366) throw badRequest('El rango máximo es de un año');
    range = { from, to };
  } else throw badRequest('Periodo inválido (today, 7d, 30d, custom)');
  return { ...range, tz, today };
}

// $1 restaurant_id, $2 tz, $3 from date, $4 to date
const IN_RANGE = `e.restaurant_id = $1
  AND e.created_at >= ($3::date::timestamp AT TIME ZONE $2)
  AND e.created_at <  (($4::date + 1)::timestamp AT TIME ZONE $2)`;
const rangeParams = (restaurantId, r) => [restaurantId, r.tz, r.from, r.to];

export async function summary(restaurantId) {
  const tz = await restaurantTz(restaurantId);
  const today = localToday(tz);
  const yesterday = isoDay(new Date(Date.parse(today) - DAY_MS));
  // Yesterday is cut at the same time of day, so "vs. ayer" compares like with like.
  const counts = async (day, cutoff) => {
    const { rows: [c] } = await query(
      `SELECT count(*) FILTER (WHERE event_type = 'menu_view')::int AS views,
              count(DISTINCT session_id)::int AS sessions,
              count(*) FILTER (WHERE event_type = 'item_tap')::int AS item_taps,
              count(*) FILTER (WHERE event_type = 'suggestion_shown')::int AS suggestions_shown,
              count(*) FILTER (WHERE event_type = 'suggestion_tapped')::int AS suggestions_tapped
       FROM events e WHERE ${IN_RANGE} AND e.created_at < $5`,
      [restaurantId, tz, day, day, cutoff],
    );
    return c;
  };
  const now = new Date();
  const [t, y, top] = await Promise.all([
    counts(today, now),
    counts(yesterday, new Date(now.getTime() - DAY_MS)),
    query(
      `SELECT i.id, i.name, i.image_url, count(*)::int AS taps
       FROM events e JOIN menu_items i ON i.id = e.item_id
       WHERE ${IN_RANGE} AND e.event_type = 'item_tap'
       GROUP BY i.id ORDER BY taps DESC, i.name LIMIT 3`,
      [restaurantId, tz, today, today],
    ),
  ]);
  return { date: today, today: t, yesterday: y, top_items: top.rows };
}

export async function topItems(restaurantId, params, { bottom = false, limit = 10 } = {}) {
  const r = await resolveRange(restaurantId, params);
  const { rows } = await query(
    `WITH stats AS (
       SELECT e.item_id,
              count(*) FILTER (WHERE e.event_type = 'item_tap') AS taps,
              count(*) FILTER (WHERE e.event_type = 'item_view') AS impressions
       FROM events e WHERE ${IN_RANGE} AND e.item_id IS NOT NULL
       GROUP BY e.item_id
     )
     SELECT i.id, i.name, c.name AS category_name, i.price, i.image_url,
            coalesce(s.taps, 0)::int AS taps, coalesce(s.impressions, 0)::int AS impressions,
            CASE WHEN coalesce(s.impressions, 0) > 0 THEN round(s.taps::numeric / s.impressions, 3) ELSE 0 END::float AS tap_rate
     FROM menu_items i
     JOIN categories c ON c.id = i.category_id
     LEFT JOIN stats s ON s.item_id = i.id
     WHERE i.restaurant_id = $1 AND i.deleted_at IS NULL AND i.is_active
       AND c.deleted_at IS NULL AND c.is_active
     ORDER BY taps ${bottom ? 'ASC' : 'DESC'}, impressions ${bottom ? 'ASC' : 'DESC'}, i.name
     LIMIT ${Number(limit)}`,
    rangeParams(restaurantId, r),
  );
  return { range: r, items: rows };
}

export async function categories(restaurantId, params) {
  const r = await resolveRange(restaurantId, params);
  const { rows } = await query(
    `WITH ev AS (
       SELECT e.event_type, coalesce(e.category_id, i.category_id) AS category_id
       FROM events e LEFT JOIN menu_items i ON i.id = e.item_id
       WHERE ${IN_RANGE} AND e.event_type IN ('category_view', 'item_tap')
     )
     SELECT c.id, c.name,
            count(ev.*) FILTER (WHERE ev.event_type = 'category_view')::int AS views,
            count(ev.*) FILTER (WHERE ev.event_type = 'item_tap')::int AS item_taps
     FROM categories c LEFT JOIN ev ON ev.category_id = c.id
     WHERE c.restaurant_id = $1 AND c.deleted_at IS NULL
     GROUP BY c.id ORDER BY c.display_order`,
    rangeParams(restaurantId, r),
  );
  return { range: r, categories: rows };
}

export async function peakHours(restaurantId, params) {
  const r = await resolveRange(restaurantId, params);
  const { rows } = await query(
    `SELECT extract(hour FROM e.created_at AT TIME ZONE $2)::int AS hour, count(*)::int AS views
     FROM events e WHERE ${IN_RANGE} AND e.event_type = 'menu_view'
     GROUP BY 1`,
    rangeParams(restaurantId, r),
  );
  const byHour = new Map(rows.map((x) => [x.hour, x.views]));
  return { range: r, hours: Array.from({ length: 24 }, (_, hour) => ({ hour, views: byHour.get(hour) || 0 })) };
}

/** granularity: day | week (weeks start Monday). */
export async function trends(restaurantId, params, granularity = 'day') {
  const r = await resolveRange(restaurantId, { period: '30d', ...params });
  const [{ rows: stored }, live] = await Promise.all([
    query(
      `SELECT date, total_views, unique_sessions FROM daily_stats
       WHERE restaurant_id = $1 AND date BETWEEN $2 AND $3`,
      [restaurantId, r.from, r.to],
    ),
    // Today is not aggregated yet (nightly job) — compute it live.
    r.to === r.today
      ? query(
          `SELECT count(*) FILTER (WHERE event_type = 'menu_view')::int AS total_views,
                  count(DISTINCT session_id)::int AS unique_sessions
           FROM events e WHERE ${IN_RANGE}`,
          [restaurantId, r.tz, r.today, r.today],
        )
      : null,
  ]);
  const byDate = new Map(stored.map((s) => [s.date, s]));
  if (live) byDate.set(r.today, live.rows[0]);

  const days = [];
  for (let t = Date.parse(r.from); t <= Date.parse(r.to); t += DAY_MS) {
    const date = isoDay(new Date(t));
    const s = byDate.get(date);
    days.push({ date, views: s?.total_views || 0, sessions: s?.unique_sessions || 0 });
  }
  if (granularity !== 'week') return { range: r, granularity: 'day', series: days };

  const weeks = new Map();
  for (const d of days) {
    const dt = new Date(`${d.date}T00:00:00Z`);
    const monday = isoDay(new Date(dt.getTime() - ((dt.getUTCDay() + 6) % 7) * DAY_MS));
    const w = weeks.get(monday) || { date: monday, views: 0, sessions: 0 };
    w.views += d.views;
    w.sessions += d.sessions;
    weeks.set(monday, w);
  }
  return { range: r, granularity: 'week', series: [...weeks.values()] };
}

export async function suggestions(restaurantId, params) {
  const r = await resolveRange(restaurantId, params);
  const { rows } = await query(
    `WITH ev AS (
       SELECT e.event_type, e.metadata->>'rule_id' AS rule_id
       FROM events e WHERE ${IN_RANGE} AND e.event_type IN ('suggestion_shown', 'suggestion_tapped')
     )
     SELECT x.id AS rule_id, s.name AS source_name, g.name AS suggested_name, x.suggestion_type, x.is_active,
            count(ev.*) FILTER (WHERE ev.event_type = 'suggestion_shown')::int AS shown,
            count(ev.*) FILTER (WHERE ev.event_type = 'suggestion_tapped')::int AS tapped
     FROM cross_sell_rules x
     JOIN menu_items s ON s.id = x.source_item_id
     JOIN menu_items g ON g.id = x.suggested_item_id
     LEFT JOIN ev ON ev.rule_id = x.id::text
     WHERE x.restaurant_id = $1
     GROUP BY x.id, s.name, g.name ORDER BY shown DESC, tapped DESC`,
    rangeParams(restaurantId, r),
  );
  const rules = rows.map((x) => ({ ...x, rate: x.shown ? Number((x.tapped / x.shown).toFixed(3)) : 0 }));
  const shown = rules.reduce((a, x) => a + x.shown, 0);
  const tapped = rules.reduce((a, x) => a + x.tapped, 0);
  return { range: r, totals: { shown, tapped, rate: shown ? Number((tapped / shown).toFixed(3)) : 0 }, rules };
}
