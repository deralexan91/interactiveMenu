import jwt from 'jsonwebtoken';
import config from '../config.js';
import { HttpError } from '../utils/validators.js';

/** Verifies "Authorization: Bearer <jwt>" and sets req.user = { id, restaurantId, role }. */
export function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Inicia sesión para continuar'));
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: payload.sub, restaurantId: payload.rid, role: payload.role };
    next();
  } catch {
    next(new HttpError(401, 'Sesión expirada, vuelve a iniciar sesión'));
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
