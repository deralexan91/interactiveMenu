// Shared Recharts styling: recessive hairline grid/axes, thin marks, text in ink tokens.
export const SERIES = { primary: '#2a78d6', secondary: '#eb6834' };
export const GRID = '#eeedeb';
export const AXIS_TICK = { fill: '#78716c', fontSize: 12 };
export const BAR_RADIUS_H = [0, 4, 4, 0]; // horizontal bars: rounded data end, square at baseline
export const BAR_RADIUS_V = [4, 4, 0, 0];

/** Tooltip body: label + one row per series with a color swatch (text stays ink). */
export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter = (v) => v }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-ink">{labelFormatter ? labelFormatter(label, payload) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-ink-soft">
          <span className="size-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
          {p.name}: <span className="font-semibold text-ink">{valueFormatter(p.value)}</span>
        </p>
      ))}
    </div>
  );
}
