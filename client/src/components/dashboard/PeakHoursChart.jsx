import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatHour, formatNumber } from '../../utils/formatters.js';
import { AXIS_TICK, BAR_RADIUS_V, ChartTooltip, GRID, SERIES } from './chartTheme.jsx';
import { ChartCard, DataTable } from './DashboardLayout.jsx';

export default function PeakHoursChart({ state }) {
  const hours = state.data?.hours || [];
  const peak = hours.reduce((best, h) => (h.views > (best?.views ?? -1) ? h : best), null);
  return (
    <ChartCard
      title="Horas pico"
      subtitle={peak?.views ? `Más escaneos a las ${formatHour(peak.hour)} (hora del restaurante)` : 'Escaneos del QR por hora'}
      state={state}
      empty={!hours.some((h) => h.views > 0)}
      table={
        <DataTable
          columns={[
            { key: 'hour', label: 'Hora', format: formatHour },
            { key: 'views', label: 'Escaneos', align: 'right', format: formatNumber },
          ]}
          rows={hours.filter((h) => h.views > 0)}
          rowKey={(r) => r.hour}
        />
      }
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={hours} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="hour" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} interval={2} tickFormatter={(h) => `${h}h`} />
          <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
          <Tooltip cursor={{ fill: '#f5f5f4' }} content={<ChartTooltip labelFormatter={(h) => `${formatHour(h)} – ${formatHour((h + 1) % 24)}`} valueFormatter={formatNumber} />} />
          <Bar dataKey="views" name="Escaneos" fill={SERIES.primary} radius={BAR_RADIUS_V} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
