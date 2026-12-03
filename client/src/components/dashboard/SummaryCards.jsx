import { delta, formatNumber, formatPercent } from '../../utils/formatters.js';
import LoadingSpinner from '../shared/LoadingSpinner.jsx';

function Delta({ current, previous }) {
  const d = delta(current, previous);
  if (d === null) return <span className="text-xs text-ink-mute">Sin datos de ayer</span>;
  const up = d >= 0;
  return (
    <span className="text-xs text-ink-soft">
      <span aria-hidden="true" className={up ? 'text-ok' : 'text-danger'}>{up ? '▲' : '▼'}</span>{' '}
      <span className="sr-only">{up ? 'Sube' : 'Baja'} </span>
      {formatPercent(Math.abs(d), 0)} vs. ayer a esta hora
    </span>
  );
}

function Tile({ label, value, children }) {
  return (
    <div className="card p-4">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

/** Today's snapshot (always "hoy", independent of the period selector). */
export default function SummaryCards({ state }) {
  if (state.loading) return <LoadingSpinner />;
  if (state.error) return <p role="alert" className="text-danger">{state.error.message}</p>;
  const { today: t, yesterday: y, top_items: top } = state.data;
  const rate = (c) => (c.suggestions_shown ? c.suggestions_tapped / c.suggestions_shown : 0);

  return (
    <section aria-labelledby="today-title" className="space-y-3">
      <h2 id="today-title" className="text-sm font-semibold text-ink-soft">Hoy</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Tile label="Escaneos del menú" value={formatNumber(t.views)}><Delta current={t.views} previous={y.views} /></Tile>
        <Tile label="Visitantes únicos" value={formatNumber(t.sessions)}><Delta current={t.sessions} previous={y.sessions} /></Tile>
        <Tile label="Platos abiertos" value={formatNumber(t.item_taps)}><Delta current={t.item_taps} previous={y.item_taps} /></Tile>
        <Tile label="Clics en sugerencias" value={formatPercent(rate(t))}>
          <span className="text-xs text-ink-soft">{formatNumber(t.suggestions_tapped)} de {formatNumber(t.suggestions_shown)} mostradas</span>
        </Tile>
        <div className="card p-4 sm:col-span-2 xl:col-span-1">
          <p className="text-sm text-ink-soft">Lo más visto hoy</p>
          {top.length ? (
            <ol className="mt-2 space-y-1.5 text-sm">
              {top.map((item, i) => (
                <li key={item.id} className="flex items-baseline gap-2">
                  <span className="w-4 text-ink-mute">{i + 1}.</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                  <span className="text-ink-mute tabular-nums">{formatNumber(item.taps)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-ink-mute">Sin aperturas todavía.</p>
          )}
        </div>
      </div>
    </section>
  );
}
