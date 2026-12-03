export { isWithinWindow, nowMinutesInZone, toMinutes } from '@menuia/shared';

/** {"start":"06:00","end":"11:00"} → "6:00 – 11:00"; null → "Todo el día" */
export function describeWindow(window) {
  if (!window) return 'Todo el día';
  const fmt = (t) => t.replace(/^0(\d)/, '$1');
  return `${fmt(window.start)} – ${fmt(window.end)}`;
}

/** Common IANA zones for LatAm customers; Colombia first. */
export const TIMEZONES = [
  'America/Bogota',
  'America/Mexico_City',
  'America/Lima',
  'America/Guayaquil',
  'America/Panama',
  'America/Caracas',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'Europe/Madrid',
];
