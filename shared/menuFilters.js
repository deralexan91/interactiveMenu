// Pure menu filtering used by the API (?time=&allergens=&dietary=) and the client (live, no API call).
import { isWithinWindow } from './time.js';
import { MAX_SUGGESTIONS } from './eventTypes.js';

/** Normalise search text: lowercase, no accents. */
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function itemMatches(item, { allergens = [], dietary = [], search = '' } = {}) {
  if (allergens.length && allergens.some((a) => item.allergens?.includes(a))) return false;
  if (dietary.length && !dietary.every((d) => item.dietary_tags?.includes(d))) return false;
  if (search) {
    const q = fold(search.trim());
    if (q && !fold(`${item.name} ${item.description || ''}`).includes(q)) return false;
  }
  return true;
}

/**
 * Returns { categories } keeping only categories open at `minutes` (null = ignore time)
 * and items matching the filters. Empty categories are dropped.
 */
export function filterMenu(menu, { minutes = null, allergens = [], dietary = [], search = '' } = {}) {
  const categories = menu.categories
    .filter((c) => minutes === null || isWithinWindow(c.time_available, minutes))
    .map((c) => ({ ...c, items: c.items.filter((i) => itemMatches(i, { allergens, dietary, search })) }))
    .filter((c) => c.items.length > 0);
  return { ...menu, categories };
}

/** Ids of items currently visible after filtering. */
export const visibleItemIds = (filteredMenu) =>
  new Set(filteredMenu.categories.flatMap((c) => c.items.map((i) => i.id)));

/**
 * Up to MAX_SUGGESTIONS cross-sells for an item, skipping suggestions that are not
 * currently visible (outside their time window or hidden by the active filters).
 * This is what makes coffee show up at 3 pm and beer at 7 pm.
 */
export function suggestionsFor(menu, itemId, visibleIds) {
  const rules = menu.cross_sells?.[itemId] || [];
  const byId = new Map(menu.categories.flatMap((c) => c.items.map((i) => [i.id, i])));
  return rules
    .filter((r) => (!visibleIds || visibleIds.has(r.suggested_item_id)) && byId.has(r.suggested_item_id))
    .sort((a, b) => a.priority - b.priority)
    .slice(0, MAX_SUGGESTIONS)
    .map((r) => ({ ...r, item: byId.get(r.suggested_item_id) }));
}
