import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber, formatShortDate } from '../../utils/formatters.js';
import { AXIS_TICK, ChartTooltip, GRID, SERIES } from './chartTheme.jsx';
import { ChartCard, DataTable } from './DashboardLayout.jsx';

// Both series are counts of the same unit, so they share one y-axis.
export default function TrendChart({ state, granularity, onGranularity }) {
  const series = state.data?.series || [];
  const weekly = granularity === 'week';
  const label = (d) => (weekly ? `Semana del ${formatShortDate(d)}` : formatShortDate(d));

  return (
    <ChartCard
      title="Tendencia"
      subtitle={weekly ? 'Totales por semana (lunes a domingo)' : 'Totales por día'}
      state={state}
      empty={!series.some((d) => d.views > 0)}
      actions={
        <div role="group" aria-label="Agrupar por" className="flex gap-1">
          <button type="button" className="chip px-2.5 py-1 text-xs" aria-pressed={!weekly} onClick={() => onGranularity('day')}>Día</button>
          <button type="button" className="chip px-2.5 py-1 text-xs" aria-pressed={weekly} onClick={() => onGranularity('week')}>Semana</button>
        </div>
      }
      table={
        <DataTable
          columns={[
            { key: 'date', label: weekly ? 'Semana' : 'Fecha', format: label },
            { key: 'views', label: 'Escaneos', align: 'right', format: formatNumber },
            { key: 'sessions', label: 'Visitantes únicos', align: 'right', format: formatNumber },
          ]}
          rows={series}
          rowKey={(r) => r.date}
        />
      }
    >
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="date" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} tickFormatter={formatShortDate} minTickGap={24} />
          <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
          <Tooltip cursor={{ stroke: '#a8a29e', strokeWidth: 1 }} content={<ChartTooltip labelFormatter={label} valueFormatter={formatNumber} />} />
          <Legend
            verticalAlign="top"
            align="left"
            height={28}
            iconType="plainline"
            wrapperStyle={{ fontSize: 12, paddingLeft: 12 }}
            formatter={(value) => <span className="text-ink-soft">{value}</span>}
          />
          <Line type="monotone" dataKey="views" name="Escaneos" stroke={SERIES.primary} strokeWidth={2} dot={weekly ? { r: 4 } : false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
          <Line type="monotone" dataKey="sessions" name="Visitantes únicos" stroke={SERIES.secondary} strokeWidth={2} dot={weekly ? { r: 4 } : false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
