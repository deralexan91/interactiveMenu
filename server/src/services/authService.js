import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../db/pool.js';
import { signToken } from '../middleware/authMiddleware.js';
import { HttpError, notFound } from '../utils/validators.js';
import { uniqueSlug } from '../utils/slugify.js';

const ROUNDS = 10;
// Compared against when the email doesn't exist, so response time doesn't reveal accounts.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', ROUNDS);

const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, restaurant_id: u.restaurant_id });

async function assertEmailFree(email, db = { query }) {
  const { rowCount } = await db.query('SELECT 1 FROM admin_users WHERE email = $1', [email]);
  if (rowCount) throw new HttpError(409, 'Ya existe una cuenta con ese correo');
}

/** Public self-signup: creates the restaurant and its owner in one transaction. */
export async function signup({ restaurantName, city, name, email, password }) {
  return withTransaction(async (client) => {
    await assertEmailFree(email, client);
    const slug = await uniqueSlug(`${restaurantName} ${city || ''}`, async (s) =>
      (await client.query('SELECT 1 FROM restaurants WHERE slug = $1', [s])).rowCount > 0,
    );
    const { rows: [restaurant] } = await client.query(
      'INSERT INTO restaurants (name, slug, city) VALUES ($1, $2, $3) RETURNING id, name, slug',
      [restaurantName, slug, city],
    );
    const hash = await bcrypt.hash(password, ROUNDS);
    const { rows: [user] } = await client.query(
      `INSERT INTO admin_users (restaurant_id, email, password_hash, name, role)
       VALUES ($1, $2, $3, $4, 'owner') RETURNING *`,
      [restaurant.id, email, hash, name],
    );
    return { token: signToken(user), user: publicUser(user), restaurant };
  });
}

/** Owner adds a manager to their restaurant (sets an initial password to share). */
export async function createManager(restaurantId, { name, email, password }) {
  await assertEmailFree(email);
  const hash = await bcrypt.hash(password, ROUNDS);
  const { rows: [user] } = await query(
    `INSERT INTO admin_users (restaurant_id, email, password_hash, name, role)
     VALUES ($1, $2, $3, $4, 'manager') RETURNING *`,
    [restaurantId, email, hash, name],
  );
  return publicUser(user);
}

export async function login(email, password) {
  const { rows: [user] } = await query(
    `SELECT u.* FROM admin_users u JOIN restaurants r ON r.id = u.restaurant_id
     WHERE u.email = $1 AND r.is_active`,
    [email],
  );
  const ok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Correo o contraseña incorrectos');
  return { token: signToken(user), user: publicUser(user) };
}

export async function me(userId) {
  const { rows: [row] } = await query(
    `SELECT u.id, u.email, u.name, u.role, u.restaurant_id,
            json_build_object('id', r.id, 'name', r.name, 'slug', r.slug, 'logo_url', r.logo_url) AS restaurant
     FROM admin_users u JOIN restaurants r ON r.id = u.restaurant_id WHERE u.id = $1`,
    [userId],
  );
  if (!row) throw new HttpError(401, 'La cuenta ya no existe');
  return row;
}

export async function listUsers(restaurantId) {
  const { rows } = await query(
    `SELECT id, email, name, role, created_at FROM admin_users
     WHERE restaurant_id = $1 ORDER BY role DESC, created_at`,
    [restaurantId],
  );
  return rows;
}

export async function deleteUser(restaurantId, userId, actingUserId) {
  if (userId === actingUserId) throw new HttpError(400, 'No puedes eliminar tu propia cuenta');
  const { rowCount } = await query(
    "DELETE FROM admin_users WHERE id = $1 AND restaurant_id = $2 AND role = 'manager'",
    [userId, restaurantId],
  );
  if (!rowCount) throw notFound('Usuario no encontrado');
}
