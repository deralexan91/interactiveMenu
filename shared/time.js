// Time-window helpers shared by server (?time= filter) and client (live filter).

/** "HH:MM" -> minutes since midnight, or null if invalid. */
export function toMinutes(hhmm) {
  if (typeof hhmm !== 'string') return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * Is `minutes` inside the window? null window = always available.
 * Windows that cross midnight (e.g. 18:00–02:00) are supported.
 */
export function isWithinWindow(window, minutes) {
  if (!window) return true;
  const start = toMinutes(window.start);
  const end = toMinutes(window.end);
  if (start === null || end === null || start === end) return true;
  return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

/** Current minutes since midnight in an IANA timezone (e.g. America/Bogota). */
export function nowMinutesInZone(timeZone, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour').value);
  const m = Number(parts.find((p) => p.type === 'minute').value);
  return h * 60 + m;
}
