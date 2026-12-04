// Loads a whole menu (categories, dishes, suggestions) from a JSON file into an existing restaurant.
//   npm run menu:import -- <restaurant-slug> <file.json> [--replace]
// Example: npm run menu:import -- cantaritos src/db/menus/cantaritos.json
// Optional per dish: "recommended": true (shown in «Recomendados» at the top of the menu).
// Images: "image" per dish and restaurant.cover_image_url / logo_url (URLs, or paths served by the web app such as /demo/…).
// Refuses if the restaurant already has categories, unless --replace (deletes its current menu first).
// The running API caches menus for 5 minutes: the new menu may take that long to appear.
import fs from 'node:fs';
import path from 'node:path';
import { SUGGESTION_TYPES } from '@menuia/shared';
import pool, { withTransaction } from '../src/db/pool.js';
import { slugify } from '../src/utils/slugify.js';

const args = process.argv.slice(2);
const replace = args.includes('--replace');
const [slug, file] = args.filter((a) => !a.startsWith('--'));

function validate(menu) {
  if (!Array.isArray(menu.categories) || !menu.categories.length) throw new Error('El archivo no tiene "categories"');
  const names = new Set();
  for (const c of menu.categories) {
    if (!c.name) throw new Error('Hay una categoría sin "name"');
    const t = c.time_available;
    if (t && !(/^\d{2}:\d{2}$/.test(t.start) && /^\d{2}:\d{2}$/.test(t.end))) throw new Error(`Horario inválido en «${c.name}»: usa {"start":"HH:MM","end":"HH:MM"}`);
    for (const i of c.items || []) {
      if (!i.name || !(Number(i.price) >= 0)) throw new Error(`Plato inválido en «${c.name}»: ${JSON.stringify(i)}`);
      if (names.has(i.name)) throw new Error(`Plato repetido: «${i.name}»`);
      names.add(i.name);
    }
  }
  for (const x of menu.cross_sells || []) {
    if (!names.has(x.source) || !names.has(x.suggested)) throw new Error(`Sugerencia con un plato que no existe: ${JSON.stringify(x)}`);
    if (!SUGGESTION_TYPES[x.type || 'complement']) throw new Error(`Tipo de sugerencia inválido: ${x.type}`);
  }
}

async function run() {
  if (!slug || !file) throw new Error('Uso: npm run menu:import -- <slug-del-restaurante> <archivo.json> [--replace]');
  const menu = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  validate(menu);

  const { rows: [restaurant] } = await pool.query('SELECT id, name FROM restaurants WHERE slug = $1', [slug]);
  if (!restaurant) throw new Error(`No existe un restaurante con la dirección «${slug}»`);

  const counts = await withTransaction(async (client) => {
    const { rows: [{ n }] } = await client.query(
      'SELECT count(*)::int AS n FROM categories WHERE restaurant_id = $1 AND deleted_at IS NULL',
      [restaurant.id],
    );
    if (n && !replace) throw new Error(`«${restaurant.name}» ya tiene ${n} categorías. Usa --replace para sustituir su menú.`);
    if (replace) await client.query('DELETE FROM categories WHERE restaurant_id = $1', [restaurant.id]); // cascades to dishes and rules

    const info = menu.restaurant || {};
    await client.query(
      `UPDATE restaurants SET name = COALESCE($2, name), description = COALESCE($3, description),
              cuisine_type = COALESCE($4, cuisine_type), cover_image_url = COALESCE($5, cover_image_url),
              logo_url = COALESCE($6, logo_url) WHERE id = $1`,
      [restaurant.id, info.name ?? null, info.description ?? null, info.cuisine_type ?? null, info.cover_image_url ?? null, info.logo_url ?? null],
    );

    const itemIds = new Map();
    let items = 0;
    for (const [ci, c] of menu.categories.entries()) {
      const { rows: [category] } = await client.query(
        `INSERT INTO categories (restaurant_id, name, slug, display_order, time_available)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [restaurant.id, c.name, slugify(c.name), ci + 1, c.time_available ? JSON.stringify(c.time_available) : null],
      );
      for (const [ii, i] of (c.items || []).entries()) {
        const { rows: [item] } = await client.query(
          `INSERT INTO menu_items (restaurant_id, category_id, name, slug, description, price, image_url, allergens, dietary_tags, is_recommended, display_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
          [
            restaurant.id, category.id, i.name, slugify(i.name), i.description || null, Number(i.price), i.image || null,
            JSON.stringify(i.allergens || []), JSON.stringify(i.dietary_tags || []), i.recommended === true, ii + 1,
          ],
        );
        itemIds.set(i.name, item.id);
        items += 1;
      }
    }

    const priority = new Map();
    for (const x of menu.cross_sells || []) {
      const type = x.type || 'complement';
      const prio = (priority.get(x.source) || 0) + 1;
      priority.set(x.source, prio);
      await client.query(
        `INSERT INTO cross_sell_rules (restaurant_id, source_item_id, suggested_item_id, suggestion_type, display_text, priority)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [restaurant.id, itemIds.get(x.source), itemIds.get(x.suggested), type, x.text || SUGGESTION_TYPES[type], prio],
      );
    }
    return { categories: menu.categories.length, items, rules: (menu.cross_sells || []).length };
  });

  console.log(`[menu:import] «${restaurant.name}»: ${counts.categories} categorías, ${counts.items} platos, ${counts.rules} sugerencias`);
  console.log('[menu:import] El menú puede tardar hasta 5 minutos en aparecer (caché de la API).');
}

run()
  .catch((err) => {
    console.error('[menu:import] failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
