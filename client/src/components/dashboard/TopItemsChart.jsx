import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber, formatPercent } from '../../utils/formatters.js';
import { AXIS_TICK, BAR_RADIUS_H, ChartTooltip, GRID, SERIES } from './chartTheme.jsx';
import { ChartCard, DataTable } from './DashboardLayout.jsx';

const truncate = (s, n = 22) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Horizontal bars, one series, value at the bar tip. data: [{ name, value }] */
export function HBarChart({ data, valueLabel }) {
  return (
    <ResponsiveContainer width="100%" height={data.length * 34 + 16}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 44, bottom: 0, left: 4 }} barCategoryGap={8}>
        <CartesianGrid horizontal={false} stroke={GRID} />
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis type="category" dataKey="name" width={150} tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={(v) => truncate(v)} />
        <Tooltip cursor={{ fill: '#f5f5f4' }} content={<ChartTooltip valueFormatter={formatNumber} />} />
        <Bar dataKey="value" name={valueLabel} fill={SERIES.primary} radius={BAR_RADIUS_H} barSize={18} isAnimationActive={false}>
          <LabelList dataKey="value" position="right" formatter={formatNumber} style={{ fill: '#57534e', fontSize: 12, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

const columns = [
  { key: 'name', label: 'Plato' },
  { key: 'category_name', label: 'Categoría' },
  { key: 'taps', label: 'Aperturas', align: 'right', format: formatNumber },
  { key: 'impressions', label: 'Vistas en lista', align: 'right', format: formatNumber },
  { key: 'tap_rate', label: 'Tasa', align: 'right', format: (v) => formatPercent(v) },
];

export default function TopItemsChart({ state }) {
  const items = state.data?.items || [];
  return (
    <ChartCard
      title="Platos más vistos"
      subtitle="Veces que abrieron el detalle del plato"
      state={state}
      empty={!items.some((i) => i.taps > 0)}
      table={<DataTable columns={columns} rows={items} rowKey={(r) => r.id} />}
    >
      <HBarChart data={items.map((i) => ({ name: i.name, value: i.taps }))} valueLabel="Aperturas" />
    </ChartCard>
  );
}

/** Least-seen items: a table reads better than bars when many values are 0. */
export function BottomItems({ state }) {
  const items = state.data?.items || [];
  return (
    <ChartCard title="Platos menos vistos" subtitle="Candidatos a mejorar foto, descripción o posición" state={state} empty={!items.length}>
      <div className="px-2">
        <DataTable columns={columns.filter((c) => c.key !== 'category_name')} rows={items} rowKey={(r) => r.id} />
      </div>
    </ChartCard>
  );
}

export function CategoriesChart({ state }) {
  const cats = state.data?.categories || [];
  return (
    <ChartCard
      title="Visitas por categoría"
      subtitle="Veces que abrieron o recorrieron cada categoría"
      state={state}
      empty={!cats.some((c) => c.views > 0)}
      table={
        <DataTable
          columns={[
            { key: 'name', label: 'Categoría' },
            { key: 'views', label: 'Visitas', align: 'right', format: formatNumber },
            { key: 'item_taps', label: 'Platos abiertos', align: 'right', format: formatNumber },
          ]}
          rows={cats}
          rowKey={(r) => r.id}
        />
      }
    >
      <HBarChart data={cats.map((c) => ({ name: c.name, value: c.views }))} valueLabel="Visitas" />
    </ChartCard>
  );
}
