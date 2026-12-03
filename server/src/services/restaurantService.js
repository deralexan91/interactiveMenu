import QRCode from 'qrcode';
import { RESERVED_SLUGS } from '@menuia/shared';
import config from '../config.js';
import { query } from '../db/pool.js';
import { HttpError, notFound, badRequest, buildUpdate } from '../utils/validators.js';
import { invalidateMenu, invalidateSlug } from './menuService.js';

const FIELDS = `id, name, slug, description, cuisine_type, logo_url, cover_image_url, address, city,
  phone, timezone, currency, is_active, created_at, updated_at`;

export async function get(restaurantId) {
  const { rows: [r] } = await query(`SELECT ${FIELDS} FROM restaurants WHERE id = $1`, [restaurantId]);
  if (!r) throw notFound('Restaurante no encontrado');
  return { ...r, menu_url: menuUrl(r.slug) };
}

export async function update(restaurantId, fields) {
  if (fields.slug !== undefined) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fields.slug) || fields.slug.length < 3) {
      throw badRequest('La URL solo admite minúsculas, números y guiones (mín. 3 caracteres)');
    }
    if (RESERVED_SLUGS.includes(fields.slug)) throw badRequest('Esa URL está reservada');
  }
  const before = await get(restaurantId);
  const { sets, values } = buildUpdate(fields, 2);
  if (!sets.length) return before;
  try {
    await query(`UPDATE restaurants SET ${sets.join(', ')} WHERE id = $1`, [restaurantId, ...values]);
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Esa URL ya la usa otro restaurante');
    throw err;
  }
  await invalidateMenu(restaurantId);
  await invalidateSlug(before.slug);
  return get(restaurantId);
}

export const menuUrl = (slug) => `${config.publicMenuUrl}/${slug}`;

/** QR for the public menu URL. Generated on demand (deterministic) instead of stored. */
export async function qrCode(restaurantId, format = 'png') {
  const { slug } = await get(restaurantId);
  const url = menuUrl(slug);
  const opts = { errorCorrectionLevel: 'M', margin: 2, color: { dark: '#111111', light: '#ffffff' } };
  if (format === 'svg') return { url, slug, contentType: 'image/svg+xml', body: await QRCode.toString(url, { ...opts, type: 'svg' }) };
  return { url, slug, contentType: 'image/png', body: await QRCode.toBuffer(url, { ...opts, width: 1024 }) };
}
