import { useState } from 'react';

const OPTIONS = [
  { value: 'today', label: 'Hoy' },
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: 'custom', label: 'Personalizado' },
];

const iso = (d) => d.toISOString().slice(0, 10);

/** value = { period, from?, to? } */
export default function PeriodSelector({ value, onChange }) {
  const [draft, setDraft] = useState({
    from: value.from || iso(new Date(Date.now() - 13 * 86_400_000)),
    to: value.to || iso(new Date()),
  });

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div role="group" aria-label="Periodo" className="flex gap-1 rounded-full border border-line bg-surface p-1">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value.period === o.value}
            onClick={() => onChange(o.value === 'custom' ? { period: 'custom', ...draft } : { period: o.value })}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${value.period === o.value ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {value.period === 'custom' && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onChange({ period: 'custom', ...draft });
          }}
        >
          <label className="text-xs text-ink-mute">
            Desde
            <input type="date" value={draft.from} max={draft.to} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} className="field mt-0.5 py-1.5" />
          </label>
          <label className="text-xs text-ink-mute">
            Hasta
            <input type="date" value={draft.to} min={draft.from} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} className="field mt-0.5 py-1.5" />
          </label>
          <button type="submit" className="btn-secondary btn-sm">Aplicar</button>
        </form>
      )}
    </div>
  );
}
