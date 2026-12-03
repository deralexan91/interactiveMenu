import { Router } from 'express';
import { authLimiter } from '../middleware/rateLimiter.js';
import { requireAuth, optionalAuth, requireOwner } from '../middleware/authMiddleware.js';
import * as authService from '../services/authService.js';
import { str, email, password, assertUuid, HttpError } from '../utils/validators.js';

const router = Router();

router.post('/login', authLimiter, async (req, res) => {
  const value = typeof req.body?.password === 'string' ? req.body.password : '';
  res.json(await authService.login(email(req.body), value));
});

// No token: public signup (creates restaurant + owner).
// Owner token: creates a manager for the owner's restaurant.
router.post('/register', authLimiter, optionalAuth, async (req, res) => {
  const name = str(req.body, 'name', { label: 'El nombre' });
  const account = { name, email: email(req.body), password: password(req.body) };

  if (req.user) {
    if (req.user.role !== 'owner') throw new HttpError(403, 'Solo el propietario puede agregar usuarios');
    return res.status(201).json({ user: await authService.createManager(req.user.restaurantId, account) });
  }
  const restaurantName = str(req.body, 'restaurant_name', { label: 'El nombre del restaurante' });
  const city = str(req.body, 'city', { max: 100, optional: true, label: 'La ciudad' }) || null;
  res.status(201).json(await authService.signup({ ...account, restaurantName, city }));
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: { ...(await authService.me(req.user.id)), impersonated: Boolean(req.user.impersonatedBy) } });
});

router.get('/users', requireAuth, requireOwner, async (req, res) => {
  res.json({ users: await authService.listUsers(req.user.restaurantId) });
});

router.delete('/users/:id', requireAuth, requireOwner, async (req, res) => {
  await authService.deleteUser(req.user.restaurantId, assertUuid(req.params.id), req.user.id);
  res.status(204).end();
});

export default router;
