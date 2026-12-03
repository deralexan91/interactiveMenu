import jwt from 'jsonwebtoken';
import config from '../config.js';
import { HttpError } from '../utils/validators.js';

const PLATFORM_SCOPE = 'platform';

function verifyBearer(req) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Inicia sesión para continuar');
  try {
    return jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Sesión expirada, vuelve a iniciar sesión');
  }
}

/**
 * Restaurant panel auth: sets req.user = { id, restaurantId, role, impersonatedBy }.
 * Platform tokens are rejected here, and restaurant tokens are rejected by requirePlatform.
 */
export function requireAuth(req, res, next) {
  try {
    const payload = verifyBearer(req);
    if (payload.scope === PLATFORM_SCOPE || !payload.rid) throw new HttpError(401, 'Inicia sesión para continuar');
    req.user = { id: payload.sub, restaurantId: payload.rid, role: payload.role, impersonatedBy: payload.imp || null };
    next();
  } catch (err) {
    next(err);
  }
}

/** MenuIA platform admin auth: sets req.admin = { id }. */
export function requirePlatform(req, res, next) {
  try {
    const payload = verifyBearer(req);
    if (payload.scope !== PLATFORM_SCOPE) throw new HttpError(401, 'Inicia sesión como administrador de MenuIA');
    req.admin = { id: payload.sub };
    next();
  } catch (err) {
    next(err);
  }
}

/** Auth only when an Authorization header is sent (a bad token still fails). */
export function optionalAuth(req, res, next) {
  if (!req.get('authorization')) return next();
  requireAuth(req, res, next);
}

export const requireOwner = (req, res, next) =>
  req.user?.role === 'owner' ? next() : next(new HttpError(403, 'Solo el propietario puede hacer esto'));

export function signToken(user) {
  return jwt.sign({ sub: user.id, rid: user.restaurant_id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export function signPlatformToken(admin) {
  return jwt.sign({ sub: admin.id, scope: PLATFORM_SCOPE }, config.jwtSecret, { expiresIn: '12h' });
}

/** Short-lived restaurant-owner token for a platform admin entering that restaurant's panel. */
export function signImpersonationToken(owner, adminId) {
  return jwt.sign({ sub: owner.id, rid: owner.restaurant_id, role: owner.role, imp: adminId }, config.jwtSecret, {
    expiresIn: '2h',
  });
}
