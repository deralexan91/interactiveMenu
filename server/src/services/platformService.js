// MenuIA platform administration: every restaurant, creating them, entering their panels, deleting them.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { query } from '../db/pool.js';
import { signImpersonationToken, signPlatformToken } from '../middleware/authMiddleware.js';
import { HttpError, notFound } from '../utils/validators.js';
import { signup } from './authService.js';
import { invalidateMenu } from './menuService.js';
import { removeRestaurantImages } from './uploadService.js';

const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 10);

export async function login(email, password) {
  const { rows: [admin] } = await query('SELECT * FROM platform_admins WHERE email = $1', [email]);
  const ok = await bcrypt.compare(password, admin?.password_hash || DUMMY_HASH);
  if (!admin || !ok) throw new HttpError(401, 'Correo o contraseña incorrectos');
  return { token: signPlatformToken(admin), admin: { id: admin.id, email: admin.email, name: admin.name } };
}

export async function me(adminId) {
  const { rows: [admin] } = await query('SELECT id, email, name FROM platform_admins WHERE id = $1', [adminId]);
  if (!admin) throw new HttpError(401, 'La cuenta ya no existe');
  return admin;
}

/** Every restaurant with its owner and a few activity figures. */
export async function listRestaurants() {
  const { rows } = await query(
    `SELECT r.id, r.name, r.slug, r.city, r.is_active, r.created_at,
            o.name AS owner_name, o.email AS owner_email,
            (SELECT count(*) FROM admin_users u WHERE u.restaurant_id = r.id)::int AS users,
            (SELECT count(*) FROM menu_items mi WHERE mi.restaurant_id = r.id AND mi.deleted_at IS NULL)::int AS items,
            (SELECT count(*) FROM events e
              WHERE e.restaurant_id = r.id AND e.event_type = 'menu_view'
                AND e.created_at > now() - interval '30 days')::int AS views_30d,
            (SELECT max(e.created_at) FROM events e WHERE e.restaurant_id = r.id) AS last_activity
     FROM restaurants r
     LEFT JOIN LATERAL (
       SELECT name, email FROM admin_users u
       WHERE u.restaurant_id = r.id AND u.role = 'owner' ORDER BY u.created_at LIMIT 1
     ) o ON true
     ORDER BY r.created_at DESC`,
  );
  return rows;
}

/** A 2-hour owner token for the restaurant, marked as opened by a platform admin. */
export async function impersonate(restaurantId, adminId) {
  const { rows: [owner] } = await query(
    `SELECT u.id, u.restaurant_id, u.role FROM admin_users u
     WHERE u.restaurant_id = $1 AND u.role = 'owner' ORDER BY u.created_at LIMIT 1`,
    [restaurantId],
  );
  if (!owner) throw notFound('Restaurante sin propietario o inexistente');
  console.log(`[platform] admin ${adminId} entered restaurant ${restaurantId}`);
  return { token: signImpersonationToken(owner, adminId) };
}

/** Deletes the restaurant and everything it owns (users, menu, rules, events, stats) plus its images. */
export async function deleteRestaurant(restaurantId, adminId) {
  await invalidateMenu(restaurantId); // reads the slug, so it must run before the row is gone
  const { rows: [deleted] } = await query('DELETE FROM restaurants WHERE id = $1 RETURNING name, slug', [restaurantId]);
  if (!deleted) throw notFound('Restaurante no encontrado');
  const images = await removeRestaurantImages(restaurantId);
  console.log(`[platform] admin ${adminId} deleted restaurant ${deleted.slug} (${images} images removed)`);
  return { ...deleted, images_removed: images };
}

/** New restaurant + owner account. Returns the generated password once when none was given. */
export async function createRestaurant({ password, ...fields }, adminId) {
  const generated = password ? null : crypto.randomBytes(9).toString('base64url'); // 12 URL-safe characters
  const { restaurant, user } = await signup({ ...fields, password: password || generated });
  console.log(`[platform] admin ${adminId} created restaurant ${restaurant.slug}`);
  return { restaurant, owner: { name: user.name, email: user.email }, password: generated };
}
