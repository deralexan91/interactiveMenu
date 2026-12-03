// Event ingestion: validates a batch from the public menu and inserts it in one statement.
import { EVENT_TYPE_LIST, DEVICE_TYPES } from '@menuia/shared';
import { query } from '../db/pool.js';
import { badRequest, isUuid } from '../utils/validators.js';

const MAX_BATCH = 100;
const MAX_METADATA_BYTES = 1024;
const MAX_AGE_MS = 6 * 60 * 60 * 1000; // late flushes from backgrounded tabs
const MAX_SKEW_MS = 5 * 60 * 1000;

function cleanMetadata(meta) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return {};
  const json = JSON.stringify(meta);
  return json.length > MAX_METADATA_BYTES ? {} : meta;
}

function cleanTimestamp(ts, now) {
  const t = ts ? Date.parse(ts) : NaN;
  if (Number.isNaN(t) || t > now + MAX_SKEW_MS || t < now - MAX_AGE_MS) return new Date(now).toISOString();
  return new Date(Math.min(t, now)).toISOString();
}

/**
 * Accepts { session_id, device_type, events: [...] } or a bare array of events
 * (each event may carry its own session_id/device_type, as in the spec's shape).
 * Invalid events are dropped, not fatal. Returns { accepted, dropped }.
 */
export async function ingest(restaurantId, body) {
  const envelope = Array.isArray(body) ? { events: body } : body || {};
  const list = envelope.events;
  if (!Array.isArray(list) || list.length === 0) throw badRequest('events debe ser una lista no vacía');
  if (list.length > MAX_BATCH) throw badRequest(`Máximo ${MAX_BATCH} eventos por lote`);

  const now = Date.now();
  const rows = [];

  for (const e of list) {
    if (!e || typeof e !== 'object') continue;
    const sessionId = e.session_id ?? envelope.session_id;
    if (typeof sessionId !== 'string' || !sessionId || sessionId.length > 100) continue;
    if (!EVENT_TYPE_LIST.includes(e.event_type)) continue;
    const device = e.device_type ?? envelope.device_type;
    rows.push({
      session: sessionId,
      type: e.event_type,
      item: isUuid(e.item_id) ? e.item_id : null,
      category: isUuid(e.category_id) ? e.category_id : null,
      metadata: JSON.stringify(cleanMetadata(e.metadata)),
      device: DEVICE_TYPES.includes(device) ? device : null,
      at: cleanTimestamp(e.timestamp, now),
    });
  }

  if (rows.length) {
    // Ids that don't belong to this restaurant (forged, or deleted since the menu was
    // loaded) become NULL via the joins instead of failing the whole batch on the FK.
    await query(
      `INSERT INTO events (restaurant_id, session_id, event_type, item_id, category_id, metadata, device_type, created_at)
       SELECT $1, u.session_id, u.event_type, mi.id, c.id, u.metadata, u.device_type, u.created_at
       FROM unnest($2::text[], $3::text[], $4::uuid[], $5::uuid[], $6::jsonb[], $7::text[], $8::timestamptz[])
            AS u(session_id, event_type, item_id, category_id, metadata, device_type, created_at)
       LEFT JOIN menu_items mi ON mi.id = u.item_id AND mi.restaurant_id = $1
       LEFT JOIN categories c ON c.id = u.category_id AND c.restaurant_id = $1`,
      [
        restaurantId,
        rows.map((r) => r.session),
        rows.map((r) => r.type),
        rows.map((r) => r.item),
        rows.map((r) => r.category),
        rows.map((r) => r.metadata),
        rows.map((r) => r.device),
        rows.map((r) => r.at),
      ],
    );
  }
  return { accepted: rows.length, dropped: list.length - rows.length };
}
