import { ALLERGENS, DIETARY_TAGS } from '../../utils/allergenHelpers.js';

/** Persistent toggle bar. Allergen chips hide items containing it; dietary chips keep only tagged items. */
export default function AllergenFilter({ filters, onToggle, onClear }) {
  const active = filters.allergens.length + filters.dietary.length;
  return (
    <div role="group" aria-label="Filtros de alérgenos y dieta" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-2">
      {active > 0 && (
        <button type="button" className="chip border-transparent bg-fill text-ink" onClick={onClear}>
          Quitar filtros ({active})
        </button>
      )}
      {DIETARY_TAGS.map((d) => (
        <button
          key={d.key}
          type="button"
          className="chip"
          aria-pressed={filters.dietary.includes(d.key)}
          onClick={() => onToggle('dietary', d.key)}
        >
          {d.label}
        </button>
      ))}
      {ALLERGENS.map((a) => (
        <button
          key={a.key}
          type="button"
          className="chip"
          aria-pressed={filters.allergens.includes(a.key)}
          onClick={() => onToggle('allergen', a.key)}
        >
          Sin {a.label.toLowerCase()}
        </button>
      ))}
    </div>
  );
}
