import LoadingSpinner from '../shared/LoadingSpinner.jsx';

/**
 * Card wrapper for one chart: title, state handling, and an accessible
 * "Ver como tabla" view of the same data.
 */
export function ChartCard({ title, subtitle, state, empty, table, actions, children, className = '' }) {
  const { loading, error } = state || {};
  return (
    <section className={`card flex flex-col ${className}`} aria-label={title}>
      <header className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-sm text-ink-mute">{subtitle}</p>}
        </div>
        {actions}
      </header>
      <div className="flex-1 px-2 pt-3 pb-2">
        {loading ? (
          <LoadingSpinner label="Cargando datos…" />
        ) : error ? (
          <p role="alert" className="px-2 py-10 text-center text-sm text-danger">{error.message}</p>
        ) : empty ? (
          <p className="px-2 py-10 text-center text-sm text-ink-mute">Aún no hay datos en este periodo.</p>
        ) : (
          children
        )}
      </div>
      {!loading && !error && !empty && table && (
        <details className="border-t border-line px-4 py-2 text-sm">
          <summary className="cursor-pointer text-ink-soft">Ver como tabla</summary>
          <div className="mt-2 max-h-72 overflow-auto">{table}</div>
        </details>
      )}
    </section>
  );
}

/** Simple data table: columns = [{ key, label, align, format }] */
export function DataTable({ columns, rows, rowKey }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-line text-xs text-ink-mute">
          {columns.map((c) => (
            <th key={c.key} scope="col" className={`py-1.5 pr-3 font-medium ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={rowKey ? rowKey(r) : i} className="border-b border-line/60 last:border-0">
            {columns.map((c) => (
              <td key={c.key} className={`py-1.5 pr-3 ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>
                {c.format ? c.format(r[c.key], r) : r[c.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function DashboardLayout({ controls, children }) {
  return (
    <div className="space-y-6">
      {controls}
      {children}
    </div>
  );
}
