import { SUGGESTION_TYPES } from '@menuia/shared';
import { query } from '../db/pool.js';
import { notFound, badRequest, buildUpdate } from '../utils/validators.js';
import { invalidateMenu } from './menuService.js';

const SELECT = `SELECT r.id, r.source_item_id, s.name AS source_name, r.suggested_item_id, g.name AS suggested_name,
  r.suggestion_type, r.display_text, r.priority, r.is_active, r.created_at
  FROM cross_sell_rules r
  JOIN menu_items s ON s.id = r.source_item_id
  JOIN menu_items g ON g.id = r.suggested_item_id`;

export async function list(restaurantId) {
  const { rows } = await query(
    `${SELECT} WHERE r.restaurant_id = $1 AND s.deleted_at IS NULL AND g.deleted_at IS NULL
     ORDER BY s.name, r.priority`,
    [restaurantId],
  );
  return rows;
}

async function get(restaurantId, id) {
  const { rows: [rule] } = await query(`${SELECT} WHERE r.id = $1 AND r.restaurant_id = $2`, [id, restaurantId]);
  if (!rule) throw notFound('Regla no encontrada');
  return rule;
}

async function assertItemsBelong(restaurantId, ids) {
  const { rowCount } = await query(
    'SELECT 1 FROM menu_items WHERE restaurant_id = $1 AND id = ANY($2::uuid[]) AND deleted_at IS NULL',
    [restaurantId, ids],
  );
  if (rowCount !== new Set(ids).size) throw badRequest('Plato no encontrado');
}

export async function create(restaurantId, f) {
  if (f.source_item_id === f.suggested_item_id) throw badRequest('Un plato no puede sugerirse a sí mismo');
  await assertItemsBelong(restaurantId, [f.source_item_id, f.suggested_item_id]);
  const type = f.suggestion_type || 'complement';
  const { rows: [{ id }] } = await query(
    `INSERT INTO cross_sell_rules (restaurant_id, source_item_id, suggested_item_id, suggestion_type, display_text, priority, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [restaurantId, f.source_item_id, f.suggested_item_id, type, f.display_text || SUGGESTION_TYPES[type], f.priority ?? 1, f.is_active ?? true],
  );
  await invalidateMenu(restaurantId);
  return get(restaurantId, id);
}

export async function update(restaurantId, id, fields) {
  const rule = await get(restaurantId, id);
  const src = fields.source_item_id ?? rule.source_item_id;
  const sug = fields.suggested_item_id ?? rule.suggested_item_id;
  if (src === sug) throw badRequest('Un plato no puede sugerirse a sí mismo');
  if (fields.source_item_id || fields.suggested_item_id) await assertItemsBelong(restaurantId, [src, sug]);
  const { sets, values } = buildUpdate(fields, 3);
  if (sets.length) {
    await query(`UPDATE cross_sell_rules SET ${sets.join(', ')} WHERE id = $1 AND restaurant_id = $2`, [id, restaurantId, ...values]);
    await invalidateMenu(restaurantId);
  }
  return get(restaurantId, id);
}

export async function remove(restaurantId, id) {
  const { rowCount } = await query('DELETE FROM cross_sell_rules WHERE id = $1 AND restaurant_id = $2', [id, restaurantId]);
  if (!rowCount) throw notFound('Regla no encontrada');
  await invalidateMenu(restaurantId);
}
