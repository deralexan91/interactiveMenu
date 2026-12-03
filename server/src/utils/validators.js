import { toMinutes } from '@menuia/shared';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (message, details) => new HttpError(400, message, details);
export const notFound = (message = 'No encontrado') => new HttpError(404, message);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v) => typeof v === 'string' && UUID_RE.test(v);

export function assertUuid(v, field = 'id') {
  if (!isUuid(v)) throw badRequest(`${field} inválido`);
  return v;
}

/** Trimmed string or throws. optional=true returns undefined when absent, null when empty. */
export function str(body, key, { max = 255, optional = false, label = key } = {}) {
  const raw = body?.[key];
  if (raw === undefined) {
    if (optional) return undefined;
    throw badRequest(`${label} es obligatorio`);
  }
  if (raw === null || (typeof raw === 'string' && raw.trim() === '')) {
    if (optional) return null;
    throw badRequest(`${label} es obligatorio`);
  }
  if (typeof raw !== 'string') throw badRequest(`${label} debe ser texto`);
  const value = raw.trim();
  if (value.length > max) throw badRequest(`${label} supera ${max} caracteres`);
  return value;
}

export function email(body, key = 'email') {
  const value = str(body, key, { label: 'El correo' }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw badRequest('Correo inválido');
  return value;
}

export function password(body, key = 'password') {
  const value = body?.[key];
  if (typeof value !== 'string' || value.length < 8) throw badRequest('La contraseña debe tener al menos 8 caracteres');
  if (value.length > 72) throw badRequest('La contraseña es demasiado larga');
  return value;
}

export function num(body, key, { min = -Infinity, max = Infinity, optional = false, integer = false, label = key } = {}) {
  const raw = body?.[key];
  if (raw === undefined || raw === null || raw === '') {
    if (optional) return undefined;
    throw badRequest(`${label} es obligatorio`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || (integer && !Number.isInteger(value)) || value < min || value > max) {
    throw badRequest(`${label} inválido`);
  }
  return value;
}

export function bool(body, key) {
  const raw = body?.[key];
  if (raw === undefined) return undefined;
  if (typeof raw !== 'boolean') throw badRequest(`${key} debe ser verdadero o falso`);
  return raw;
}

/** Array of strings restricted to `allowed`; deduplicated. */
export function stringList(body, key, allowed) {
  const raw = body?.[key];
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) throw badRequest(`${key} debe ser una lista`);
  const bad = raw.filter((v) => !allowed.includes(v));
  if (bad.length) throw badRequest(`${key}: valores no permitidos (${bad.join(', ')})`);
  return [...new Set(raw)];
}

/** {"start":"HH:MM","end":"HH:MM"} | null */
export function timeWindow(body, key = 'time_available') {
  const raw = body?.[key];
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== 'object' || toMinutes(raw.start) === null || toMinutes(raw.end) === null) {
    throw badRequest('El horario debe tener inicio y fin en formato HH:MM');
  }
  if (raw.start === raw.end) throw badRequest('El inicio y el fin del horario no pueden ser iguales');
  return { start: raw.start, end: raw.end };
}

export function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Build "SET a = $n, b = $n+1" from a {column: value} object, skipping undefined. */
export function buildUpdate(fields, startIndex = 1) {
  const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
  const sets = entries.map(([col], i) => `${col} = $${startIndex + i}`);
  const values = entries.map(([, v]) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v));
  return { sets, values };
}
