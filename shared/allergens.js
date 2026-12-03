// Allergen keys stored in menu_items.allergens (JSONB array).
// Filter semantics: an active allergen filter HIDES items that contain it.
export const ALLERGENS = [
  { key: 'gluten', label: 'Gluten' },
  { key: 'dairy', label: 'Lácteos' },
  { key: 'nuts', label: 'Frutos secos' },
  { key: 'shellfish', label: 'Mariscos' },
  { key: 'soy', label: 'Soya' },
  { key: 'eggs', label: 'Huevo' },
];

export const ALLERGEN_KEYS = ALLERGENS.map((a) => a.key);
