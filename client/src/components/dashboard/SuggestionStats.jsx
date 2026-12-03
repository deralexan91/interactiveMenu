import { formatNumber, formatPercent } from '../../utils/formatters.js';
import { ChartCard, DataTable } from './DashboardLayout.jsx';

export default function SuggestionStats({ state }) {
  const data = state.data;
  const rules = data?.rules || [];
  return (
    <ChartCard
      title="Rendimiento de las sugerencias"
      subtitle="Cuántas veces se mostró cada sugerencia y cuántas veces la tocaron"
      state={state}
      empty={!rules.length}
    >
      {data && (
        <div className="space-y-4 px-2">
          <dl className="grid grid-cols-3 gap-3">
            <div>
              <dt className="text-xs text-ink-mute">Mostradas</dt>
              <dd className="text-xl font-bold tabular-nums">{formatNumber(data.totals.shown)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-mute">Tocadas</dt>
              <dd className="text-xl font-bold tabular-nums">{formatNumber(data.totals.tapped)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-mute">Conversión</dt>
              <dd className="text-xl font-bold tabular-nums">{formatPercent(data.totals.rate)}</dd>
            </div>
          </dl>
          <div className="overflow-x-auto">
            <DataTable
              rowKey={(r) => r.rule_id}
              rows={rules}
              columns={[
                {
                  key: 'source_name',
                  label: 'Plato → sugerencia',
                  format: (v, r) => (
                    <span className={r.is_active ? '' : 'text-ink-mute'}>
                      {v} <span className="text-ink-mute">→</span> {r.suggested_name}
                      {!r.is_active && <span className="ml-1 text-xs">(inactiva)</span>}
                    </span>
                  ),
                },
                { key: 'shown', label: 'Mostrada', align: 'right', format: formatNumber },
                { key: 'tapped', label: 'Tocada', align: 'right', format: formatNumber },
                { key: 'rate', label: 'Conversión', align: 'right', format: (v) => formatPercent(v) },
              ]}
            />
          </div>
        </div>
      )}
    </ChartCard>
  );
}
