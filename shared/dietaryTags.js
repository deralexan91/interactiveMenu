// Dietary keys stored in menu_items.dietary_tags (JSONB array).
// Filter semantics: an active dietary filter SHOWS ONLY items that have the tag.
export const DIETARY_TAGS = [
  { key: 'vegetarian', label: 'Vegetariano' },
  { key: 'vegan', label: 'Vegano' },
  { key: 'sugar-free', label: 'Sin azúcar' },
  { key: 'keto', label: 'Keto' },
];

export const DIETARY_KEYS = DIETARY_TAGS.map((d) => d.key);
