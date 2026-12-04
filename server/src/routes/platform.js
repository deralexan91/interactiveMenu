import { Router } from 'express';
import { authLimiter } from '../middleware/rateLimiter.js';
import { requirePlatform } from '../middleware/authMiddleware.js';
import * as platformService from '../services/platformService.js';
import { assertUuid, email, password, str } from '../utils/validators.js';

// Mounted at /api/v1/platform. Only MenuIA's own administrators (platform_admins) get in.
const router = Router();

router.post('/login', authLimiter, async (req, res) => {
  const value = typeof req.body?.password === 'string' ? req.body.password : '';
  res.json(await platformService.login(email(req.body), value));
});

router.use(requirePlatform);

router.get('/me', async (req, res) => {
  res.json({ admin: await platformService.me(req.admin.id) });
});

router.get('/restaurants', async (req, res) => {
  res.json({ restaurants: await platformService.listRestaurants() });
});

// Creates a restaurant and its owner. Without a password, one is generated and returned once.
router.post('/restaurants', async (req, res) => {
  await platformService.me(req.admin.id);
  const b = req.body;
  const fields = {
    restaurantName: str(b, 'restaurant_name', { label: 'El nombre del restaurante' }),
    city: str(b, 'city', { max: 100, optional: true, label: 'La ciudad' }) || null,
    name: str(b, 'owner_name', { label: 'El nombre del propietario' }),
    email: email(b, 'owner_email'),
    password: b?.password ? password(b) : undefined,
  };
  res.status(201).json(await platformService.createRestaurant(fields, req.admin.id));
});

router.post('/restaurants/:id/impersonate', async (req, res) => {
  await platformService.me(req.admin.id); // the admin account must still exist
  res.json(await platformService.impersonate(assertUuid(req.params.id), req.admin.id));
});

router.delete('/restaurants/:id', async (req, res) => {
  await platformService.me(req.admin.id);
  res.json({ deleted: await platformService.deleteRestaurant(assertUuid(req.params.id), req.admin.id) });
});

export default router;
