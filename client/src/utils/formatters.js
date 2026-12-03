const moneyFormatters = new Map();

/** 24000 → "$ 24.000" (COP has no decimals in practice). */
export function formatPrice(value, currency = 'COP') {
  if (!moneyFormatters.has(currency)) {
    moneyFormatters.set(
      currency,
      new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency,
        maximumFractionDigits: currency === 'COP' ? 0 : 2,
        minimumFractionDigits: currency === 'COP' ? 0 : 2,
      }),
    );
  }
  return moneyFormatters.get(currency).format(Number(value) || 0);
}

const intFmt = new Intl.NumberFormat('es-CO');
export const formatNumber = (n) => intFmt.format(Number(n) || 0);

export const formatPercent = (ratio, digits = 1) =>
  `${(Number(ratio || 0) * 100).toLocaleString('es-CO', { maximumFractionDigits: digits, minimumFractionDigits: 0 })} %`;

/** "2026-11-27" → "27 nov" */
export function formatShortDate(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
}

/** 13 → "1 p. m." style compact hour label: "13 h" */
export const formatHour = (h) => `${String(h).padStart(2, '0')} h`;

/** Relative change, null when no baseline. */
export function delta(current, previous) {
  if (!previous) return null;
  return (current - previous) / previous;
}

/** Timestamp → "3 dic 2026" */
export const formatDate = (ts) =>
  new Date(ts).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

const relFmt = new Intl.RelativeTimeFormat('es-CO', { numeric: 'auto' });
/** Timestamp → "hace 3 horas", "ayer", "hace 12 días" */
export function formatRelative(ts) {
  const minutes = Math.round((new Date(ts) - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return relFmt.format(minutes, 'minute');
  if (Math.abs(minutes) < 60 * 24) return relFmt.format(Math.round(minutes / 60), 'hour');
  return relFmt.format(Math.round(minutes / (60 * 24)), 'day');
}
