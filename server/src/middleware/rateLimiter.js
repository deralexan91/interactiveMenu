import { rateLimit } from 'express-rate-limit';

// In-memory stores: correct for a single API instance (Railway/Render starter plan).
const message = (text) => ({ error: text });

export const publicLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Demasiadas peticiones, intenta en un momento'),
});

// Events arrive batched every 30 s, so a real visitor sends ~2/min.
export const eventsLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Demasiados eventos'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Demasiados intentos, espera 15 minutos'),
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.restaurantId || 'anon',
  message: message('Límite de generaciones con IA alcanzado, intenta en una hora'),
});
