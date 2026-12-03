import Icon from '../shared/Icon.jsx';

export default function SearchBar({ value, onChange }) {
  return (
    <div className="relative">
      <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-mute" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar un plato"
        aria-label="Buscar un plato"
        enterKeyHint="search"
        className="field rounded-full bg-fill py-2 pr-9 pl-9"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-ink-mute hover:text-ink"
          aria-label="Borrar búsqueda"
        >
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
