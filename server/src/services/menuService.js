// Public (customer) menu: cached full menu per restaurant + server-side filters.
import { filterMenu, suggestionsFor, visibleItemIds, nowMinutesInZone, toMinutes } from '@menuia/shared';
import { query } from '../db/pool.js';
import * as cache from './cacheService.js';
import { notFound } from '../utils/validators.js';

const MENU_TTL = 300; // 5 minutes

const PUBLIC_RESTAURANT_FIELDS = `id, name, slug, description, cuisine_type, logo_url, cover_image_url,
  address, city, phone, timezone, currency`;

export async function getRestaurantBySlug(slug) {
  const key = `slug:${slug}`;
  let restaurant = await cache.get(key);
  if (!restaurant) {
    const { rows } = await query(
      `SELECT ${PUBLIC_RESTAURANT_FIELDS} FROM restaurants WHERE slug = $1 AND is_active`,
      [slug],
    );
    if (!rows[0]) throw notFound('Restaurante no encontrado');
    restaurant = rows[0];
    await cache.set(key, restaurant, MENU_TTL);
  }
  return restaurant;
}

async function loadMenu(restaurant) {
  const [cats, items, rules] = await Promise.all([
    query(
      `SELECT id, name, slug, image_url, time_available, display_order
       FROM categories WHERE restaurant_id = $1 AND is_active AND deleted_at IS NULL
       ORDER BY display_order, name`,
      [restaurant.id],
    ),
    query(
      `SELECT id, category_id, name, slug, price, image_url, allergens, dietary_tags, is_popular, is_recommended, display_order,
              CASE WHEN use_ai_description AND ai_description IS NOT NULL THEN ai_description ELSE description END AS description
       FROM menu_items WHERE restaurant_id = $1 AND is_active AND deleted_at IS NULL
       ORDER BY display_order, name`,
      [restaurant.id],
    ),
    query(
      `SELECT id AS rule_id, source_item_id, suggested_item_id, suggestion_type, display_text, priority
       FROM cross_sell_rules WHERE restaurant_id = $1 AND is_active
       ORDER BY priority`,
      [restaurant.id],
    ),
  ]);

  const categories = cats.rows.map((c) => ({ ...c, items: items.rows.filter((i) => i.category_id === c.id) }));
  const cross_sells = {};
  for (const r of rules.rows) (cross_sells[r.source_item_id] ||= []).push(r);
  return { restaurant, categories, cross_sells, generated_at: new Date().toISOString() };
}

export async function getFullMenu(slug) {
  const restaurant = await getRestaurantBySlug(slug);
  const key = `menu:${restaurant.id}`;
  let menu = await cache.get(key);
  if (!menu) {
    menu = await loadMenu(restaurant);
    await cache.set(key, menu, MENU_TTL);
  }
  return menu;
}

const csv = (v) => (typeof v === 'string' && v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);

/** Applies ?time=HH:MM, ?allergens=a,b, ?dietary=x query params. No params = full menu. */
export async function getMenu(slug, params = {}) {
  const menu = await getFullMenu(slug);
  const minutes = params.time === 'now'
    ? nowMinutesInZone(menu.restaurant.timezone)
    : params.time ? toMinutes(params.time) : null;
  const allergens = csv(params.allergens);
  const dietary = csv(params.dietary);
  if (minutes === null && !allergens.length && !dietary.length) return menu;

  const filtered = filterMenu(menu, { minutes, allergens, dietary });
  const visible = visibleItemIds(filtered);
  const cross_sells = Object.fromEntries(
    Object.entries(menu.cross_sells)
      .filter(([source]) => visible.has(source))
      .map(([source, rules]) => [source, rules.filter((r) => visible.has(r.suggested_item_id))]),
  );
  return { ...filtered, cross_sells };
}

/** Single item + up to 3 suggestions available right now in the restaurant's timezone. */
export async function getItem(slug, itemSlug) {
  const menu = await getFullMenu(slug);
  const item = menu.categories.flatMap((c) => c.items).find((i) => i.slug === itemSlug);
  if (!item) throw notFound('Plato no encontrado');
  const now = filterMenu(menu, { minutes: nowMinutesInZone(menu.restaurant.timezone) });
  const suggestions = suggestionsFor(menu, item.id, visibleItemIds(now));
  return { item, suggestions };
}

export async function getPopular(slug) {
  const menu = await getFullMenu(slug);
  return menu.categories.flatMap((c) => c.items).filter((i) => i.is_popular).slice(0, 5);
}

/** Call after any admin change that affects what customers see. */
export async function invalidateMenu(restaurantId) {
  const { rows } = await query('SELECT slug FROM restaurants WHERE id = $1', [restaurantId]);
  await cache.del(`menu:${restaurantId}`, ...(rows[0] ? [`slug:${rows[0].slug}`] : []));
}

export async function invalidateSlug(slug) {
  await cache.del(`slug:${slug}`);
}
