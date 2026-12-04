// Categories + menu items CRUD for the admin panel. Every query is scoped by restaurant_id.
import { query, withTransaction } from '../db/pool.js';
import { notFound, badRequest, buildUpdate } from '../utils/validators.js';
import { uniqueSlug } from '../utils/slugify.js';
import { invalidateMenu } from './menuService.js';

async function changed(restaurantId) {
  await invalidateMenu(restaurantId);
}

const slugTaken = (table, restaurantId, exceptId) => async (slug) =>
  (await query(
    `SELECT 1 FROM ${table} WHERE restaurant_id = $1 AND slug = $2 AND deleted_at IS NULL AND id IS DISTINCT FROM $3`,
    [restaurantId, slug, exceptId ?? null],
  )).rowCount > 0;

// ── Categories ─────────────────────────────────────────────

export async function listCategories(restaurantId) {
  const { rows } = await query(
    `SELECT c.id, c.name, c.slug, c.display_order, c.image_url, c.time_available, c.is_active, c.created_at,
            count(i.id)::int AS item_count
     FROM categories c
     LEFT JOIN menu_items i ON i.category_id = c.id AND i.deleted_at IS NULL
     WHERE c.restaurant_id = $1 AND c.deleted_at IS NULL
     GROUP BY c.id ORDER BY c.display_order, c.name`,
    [restaurantId],
  );
  return rows;
}

async function getCategory(restaurantId, id) {
  const { rows: [c] } = await query(
    'SELECT * FROM categories WHERE id = $1 AND restaurant_id = $2 AND deleted_at IS NULL',
    [id, restaurantId],
  );
  if (!c) throw notFound('Categoría no encontrada');
  return c;
}

export async function createCategory(restaurantId, { name, time_available = null, image_url = null, is_active = true }) {
  const slug = await uniqueSlug(name, slugTaken('categories', restaurantId));
  const { rows: [c] } = await query(
    `INSERT INTO categories (restaurant_id, name, slug, time_available, image_url, is_active, display_order)
     VALUES ($1, $2, $3, $4, $5, $6,
       (SELECT coalesce(max(display_order), 0) + 1 FROM categories WHERE restaurant_id = $1 AND deleted_at IS NULL))
     RETURNING *`,
    [restaurantId, name, slug, time_available && JSON.stringify(time_available), image_url, is_active],
  );
  await changed(restaurantId);
  return c;
}

export async function updateCategory(restaurantId, id, fields) {
  await getCategory(restaurantId, id);
  if (fields.name) fields.slug = await uniqueSlug(fields.name, slugTaken('categories', restaurantId, id));
  const { sets, values } = buildUpdate(fields, 3);
  if (sets.length) {
    await query(`UPDATE categories SET ${sets.join(', ')} WHERE id = $1 AND restaurant_id = $2`, [id, restaurantId, ...values]);
    await changed(restaurantId);
  }
  return getCategory(restaurantId, id);
}

/** Soft-deletes the category and its items; removes cross-sell rules touching those items. */
export async function deleteCategory(restaurantId, id) {
  await getCategory(restaurantId, id);
  await withTransaction(async (client) => {
    await client.query(
      `DELETE FROM cross_sell_rules WHERE restaurant_id = $1 AND (
         source_item_id IN (SELECT id FROM menu_items WHERE category_id = $2) OR
         suggested_item_id IN (SELECT id FROM menu_items WHERE category_id = $2))`,
      [restaurantId, id],
    );
    await client.query('UPDATE menu_items SET deleted_at = now() WHERE category_id = $1 AND deleted_at IS NULL', [id]);
    await client.query('UPDATE categories SET deleted_at = now() WHERE id = $1', [id]);
  });
  await changed(restaurantId);
}

/** ids = full ordered list of category ids. */
export async function reorderCategories(restaurantId, ids) {
  await query(
    `UPDATE categories c SET display_order = o.pos
     FROM unnest($2::uuid[]) WITH ORDINALITY AS o(id, pos)
     WHERE c.id = o.id AND c.restaurant_id = $1`,
    [restaurantId, ids],
  );
  await changed(restaurantId);
  return listCategories(restaurantId);
}

// ── Items ──────────────────────────────────────────────────

const ITEM_SELECT = `SELECT i.id, i.category_id, c.name AS category_name, i.name, i.slug, i.description,
  i.ai_description, i.use_ai_description, i.price, i.image_url, i.allergens, i.dietary_tags, i.is_popular, i.is_recommended,
  i.display_order, i.is_active, i.created_at, i.updated_at
  FROM menu_items i JOIN categories c ON c.id = i.category_id`;

export async function listItems(restaurantId, { category_id, search } = {}) {
  const params = [restaurantId];
  let where = 'i.restaurant_id = $1 AND i.deleted_at IS NULL';
  if (category_id) {
    params.push(category_id);
    where += ` AND i.category_id = $${params.length}`;
  }
  if (search) {
    params.push(`%${search}%`);
    where += ` AND i.name ILIKE $${params.length}`;
  }
  const { rows } = await query(`${ITEM_SELECT} WHERE ${where} ORDER BY c.display_order, i.display_order, i.name`, params);
  return rows;
}

export async function getItem(restaurantId, id) {
  const { rows: [item] } = await query(
    `${ITEM_SELECT} WHERE i.id = $1 AND i.restaurant_id = $2 AND i.deleted_at IS NULL`,
    [id, restaurantId],
  );
  if (!item) throw notFound('Plato no encontrado');
  return item;
}

export async function createItem(restaurantId, fields) {
  await getCategory(restaurantId, fields.category_id);
  const slug = await uniqueSlug(fields.name, slugTaken('menu_items', restaurantId));
  const { rows: [{ id }] } = await query(
    `INSERT INTO menu_items (restaurant_id, category_id, name, slug, description, price, image_url,
       allergens, dietary_tags, is_active, is_recommended, display_order)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
       (SELECT coalesce(max(display_order), 0) + 1 FROM menu_items WHERE category_id = $2 AND deleted_at IS NULL))
     RETURNING id`,
    [
      restaurantId, fields.category_id, fields.name, slug, fields.description ?? null, fields.price,
      fields.image_url ?? null, JSON.stringify(fields.allergens ?? []), JSON.stringify(fields.dietary_tags ?? []),
      fields.is_active ?? true, fields.is_recommended ?? false,
    ],
  );
  await changed(restaurantId);
  return getItem(restaurantId, id);
}

export async function updateItem(restaurantId, id, fields) {
  const current = await getItem(restaurantId, id);
  if (fields.category_id && fields.category_id !== current.category_id) await getCategory(restaurantId, fields.category_id);
  if (fields.name && fields.name !== current.name) {
    fields.slug = await uniqueSlug(fields.name, slugTaken('menu_items', restaurantId, id));
  }
  if (fields.use_ai_description === true && !(fields.ai_description ?? current.ai_description)) {
    throw badRequest('Este plato aún no tiene descripción generada con IA');
  }
  const { sets, values } = buildUpdate(fields, 3);
  if (sets.length) {
    await query(`UPDATE menu_items SET ${sets.join(', ')} WHERE id = $1 AND restaurant_id = $2`, [id, restaurantId, ...values]);
    await changed(restaurantId);
  }
  return getItem(restaurantId, id);
}

export async function deleteItem(restaurantId, id) {
  await getItem(restaurantId, id);
  await withTransaction(async (client) => {
    await client.query(
      'DELETE FROM cross_sell_rules WHERE restaurant_id = $1 AND (source_item_id = $2 OR suggested_item_id = $2)',
      [restaurantId, id],
    );
    await client.query('UPDATE menu_items SET deleted_at = now(), is_popular = false WHERE id = $1', [id]);
  });
  await changed(restaurantId);
}

/** ids = ordered item ids (typically one category's items). */
export async function reorderItems(restaurantId, ids) {
  await query(
    `UPDATE menu_items m SET display_order = o.pos
     FROM unnest($2::uuid[]) WITH ORDINALITY AS o(id, pos)
     WHERE m.id = o.id AND m.restaurant_id = $1`,
    [restaurantId, ids],
  );
  await changed(restaurantId);
}
