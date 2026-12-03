// Seeds the demo restaurant and (unless --no-events) 30 days of synthetic menu traffic
// so the dashboard has something to show. Equivalent SQL-only step:
//   psql $DATABASE_URL -f server/src/db/seeds/demo-restaurant.sql
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isWithinWindow } from '@menuia/shared';
import pool, { query } from '../src/db/pool.js';
import { backfillDailyStats, recalculatePopular, aggregateDailyStats } from '../src/services/jobService.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const withEvents = !process.argv.includes('--no-events');
const DAYS = 30;
const BOGOTA_OFFSET_H = 5; // America/Bogota is UTC-5 all year (no DST)

// Deterministic PRNG so every developer gets the same demo numbers.
let seed = 20261127;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
function weighted(entries) {
  const total = entries.reduce((a, [, w]) => a + w, 0);
  let r = rand() * total;
  for (const [v, w] of entries) if ((r -= w) <= 0) return v;
  return entries.at(-1)[0];
}

// Scans per local hour: breakfast, lunch peak, onces, dinner peak.
const HOUR_WEIGHTS = [[7, 4], [8, 6], [9, 5], [10, 3], [11, 4], [12, 12], [13, 13], [14, 7], [15, 4], [16, 3], [17, 3], [18, 6], [19, 11], [20, 10], [21, 6], [22, 3]];

async function seedEvents(restaurantId) {
  const { rows: categories } = await query('SELECT id, slug, time_available FROM categories WHERE restaurant_id = $1', [restaurantId]);
  const { rows: items } = await query('SELECT id, category_id, slug FROM menu_items WHERE restaurant_id = $1', [restaurantId]);
  const { rows: rules } = await query('SELECT id, source_item_id, suggested_item_id FROM cross_sell_rules WHERE restaurant_id = $1', [restaurantId]);

  // Fixed per-item appeal; a few dishes are deliberately ignored (for "bottom items").
  const appeal = new Map(items.map((i) => [i.id, ['viudo-de-capaz', 'canelazo', 'achiras'].includes(i.slug) ? 0.15 : 0.4 + rand() * 2.6]));
  const rows = [];
  const now = Date.now();

  for (let d = DAYS - 1; d >= 0; d -= 1) {
    const dayStartUtc = new Date();
    dayStartUtc.setUTCHours(BOGOTA_OFFSET_H, 0, 0, 0); // local midnight today
    if (new Date(now).getUTCHours() < BOGOTA_OFFSET_H) dayStartUtc.setUTCDate(dayStartUtc.getUTCDate() - 1);
    dayStartUtc.setUTCDate(dayStartUtc.getUTCDate() - d);
    const weekday = new Date(dayStartUtc.getTime() + 12 * 3600e3).getUTCDay();
    const weekendBoost = weekday === 5 || weekday === 6 ? 1.45 : weekday === 0 ? 1.2 : 1;
    const growth = 1 + (DAYS - d) * 0.012;
    const sessions = Math.round((55 + rand() * 30) * weekendBoost * growth);

    for (let s = 0; s < sessions; s += 1) {
      const hour = weighted(HOUR_WEIGHTS);
      const minute = Math.floor(rand() * 60);
      let t = dayStartUtc.getTime() + (hour * 60 + minute) * 60e3;
      if (t > now) continue;
      const session = `demo-${d}-${s}-${Math.floor(rand() * 1e6)}`;
      const device = weighted([['mobile', 92], ['tablet', 5], ['desktop', 3]]);
      const push = (type, extra = {}) => {
        t += (5 + rand() * 40) * 1000;
        rows.push({ session, type, item: null, category: null, metadata: {}, device, at: new Date(Math.min(t, now)).toISOString(), ...extra });
      };

      const open = categories.filter((c) => isWithinWindow(c.time_available, hour * 60 + minute));
      const openIds = new Set(open.map((c) => c.id));
      const available = items.filter((i) => openIds.has(i.category_id));
      push('menu_view');
      if (rand() < 0.25) push('menu_view'); // re-scan / reload: views > unique visitors
      if (rand() < 0.1) push('filter_applied', { metadata: { filter_type: pick(['allergen', 'dietary']), value: pick(['gluten', 'dairy', 'vegetarian', 'vegan']) } });
      for (const c of open.slice(0, 1 + Math.floor(rand() * 3))) push('category_view', { category: c.id });

      const seen = new Set();
      const views = 4 + Math.floor(rand() * 7);
      for (let v = 0; v < views && available.length; v += 1) {
        const it = weighted(available.map((i) => [i, appeal.get(i.id)]));
        if (seen.has(it.id)) continue;
        seen.add(it.id);
        push('item_view', { item: it.id, category: it.category_id });
      }
      const taps = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < taps && seen.size; k += 1) {
        const it = weighted([...seen].map((id) => [items.find((i) => i.id === id), appeal.get(id) ** 1.5]));
        push('item_tap', { item: it.id, category: it.category_id, metadata: { source: 'category_browse' } });
        for (const r of rules.filter((x) => x.source_item_id === it.id && available.some((a) => a.id === x.suggested_item_id)).slice(0, 3)) {
          const meta = { rule_id: r.id, source_item: r.source_item_id, suggested_item: r.suggested_item_id };
          push('suggestion_shown', { item: r.suggested_item_id, metadata: meta });
          if (rand() < 0.18) {
            push('suggestion_tapped', { item: r.suggested_item_id, metadata: meta });
            push('item_tap', { item: r.suggested_item_id, metadata: { source: 'suggestion' } });
          }
        }
      }
    }
  }

  for (let i = 0; i < rows.length; i += 5000) {
    const chunk = rows.slice(i, i + 5000);
    await query(
      `INSERT INTO events (restaurant_id, session_id, event_type, item_id, category_id, metadata, device_type, created_at)
       SELECT $1, * FROM unnest($2::text[], $3::text[], $4::uuid[], $5::uuid[], $6::jsonb[], $7::text[], $8::timestamptz[])`,
      [
        restaurantId,
        chunk.map((r) => r.session), chunk.map((r) => r.type), chunk.map((r) => r.item), chunk.map((r) => r.category),
        chunk.map((r) => JSON.stringify(r.metadata)), chunk.map((r) => r.device), chunk.map((r) => r.at),
      ],
    );
  }
  return rows.length;
}

try {
  await query(fs.readFileSync(path.resolve(here, '../src/db/seeds/demo-restaurant.sql'), 'utf8'));
  const { rows: [r] } = await query("SELECT id FROM restaurants WHERE slug = 'el-fogon-ibague'");
  console.log('[seed] demo restaurant: el-fogon-ibague (demo@menuia.co / demo1234)');

  if (withEvents) {
    console.log(`[seed] events inserted: ${await seedEvents(r.id)}`);
    await backfillDailyStats(DAYS, r.id);
    await aggregateDailyStats(0, r.id);
    let popular = await recalculatePopular();
    if (!popular) {
      // Quiet hour right now (e.g. at night): badge the week's top 3 so the demo shows them.
      await query(
        `UPDATE menu_items SET is_popular = true WHERE id IN (
           SELECT item_id FROM events WHERE restaurant_id = $1 AND event_type = 'item_tap' AND item_id IS NOT NULL
             AND created_at >= now() - interval '7 days'
           GROUP BY item_id ORDER BY count(*) DESC LIMIT 3)`,
        [r.id],
      );
      popular = 3;
    }
    console.log(`[seed] daily_stats backfilled (${DAYS} days); popular items: ${popular}`);
  }
} catch (err) {
  console.error('[seed] failed:', err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
