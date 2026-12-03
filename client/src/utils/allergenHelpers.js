import { ALLERGENS, DIETARY_TAGS } from '@menuia/shared';

export { ALLERGENS, DIETARY_TAGS };

const allergenLabels = Object.fromEntries(ALLERGENS.map((a) => [a.key, a.label]));
const dietaryLabels = Object.fromEntries(DIETARY_TAGS.map((d) => [d.key, d.label]));

export const allergenLabel = (key) => allergenLabels[key] || key;
export const dietaryLabel = (key) => dietaryLabels[key] || key;

// Short marks shown on item cards (text, not emoji, so they read the same everywhere).
export const DIETARY_SHORT = { vegetarian: 'V', vegan: 'VG', 'sugar-free': 'SA', keto: 'K' };

const FILTER_KEY = 'menuia_filters';

export function loadFilters() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(FILTER_KEY) || '{}');
    return {
      allergens: Array.isArray(raw.allergens) ? raw.allergens.filter((k) => allergenLabels[k]) : [],
      dietary: Array.isArray(raw.dietary) ? raw.dietary.filter((k) => dietaryLabels[k]) : [],
    };
  } catch {
    return { allergens: [], dietary: [] };
  }
}

export function saveFilters(filters) {
  try {
    sessionStorage.setItem(FILTER_KEY, JSON.stringify(filters));
  } catch {
    /* storage unavailable */
  }
}
