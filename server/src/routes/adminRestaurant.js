import { Router } from 'express';
import { requireOwner } from '../middleware/authMiddleware.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import * as restaurantService from '../services/restaurantService.js';
import * as aiService from '../services/aiService.js';
import { imageUpload, storeImage } from '../services/uploadService.js';
import { str, isValidTimeZone, badRequest } from '../utils/validators.js';

const router = Router();

router.get('/restaurant', async (req, res) => {
  res.json({ restaurant: await restaurantService.get(req.user.restaurantId) });
});

router.put('/restaurant', requireOwner, async (req, res) => {
  const b = req.body;
  const fields = {
    name: str(b, 'name', { optional: true, label: 'El nombre' }),
    slug: str(b, 'slug', { max: 100, optional: true, label: 'La URL' })?.toLowerCase(),
    description: str(b, 'description', { max: 1000, optional: true }),
    cuisine_type: str(b, 'cuisine_type', { max: 100, optional: true }),
    address: str(b, 'address', { max: 300, optional: true }),
    city: str(b, 'city', { max: 100, optional: true }),
    phone: str(b, 'phone', { max: 20, optional: true }),
    timezone: str(b, 'timezone', { max: 50, optional: true }),
    logo_url: str(b, 'logo_url', { max: 1000, optional: true }),
    cover_image_url: str(b, 'cover_image_url', { max: 1000, optional: true }),
  };
  if (fields.name === null) throw badRequest('El nombre es obligatorio');
  if (fields.slug === null) throw badRequest('La URL es obligatoria');
  if (fields.timezone && !isValidTimeZone(fields.timezone)) throw badRequest('Zona horaria inválida');
  if (fields.timezone === null) delete fields.timezone;
  res.json({ restaurant: await restaurantService.update(req.user.restaurantId, fields) });
});

router.post('/restaurant/logo', requireOwner, imageUpload, async (req, res) => {
  const url = await storeImage(req.user.restaurantId, req.file, 'logo');
  res.json({ restaurant: await restaurantService.update(req.user.restaurantId, { logo_url: url }) });
});

router.post('/restaurant/cover', requireOwner, imageUpload, async (req, res) => {
  const url = await storeImage(req.user.restaurantId, req.file, 'cover');
  res.json({ restaurant: await restaurantService.update(req.user.restaurantId, { cover_image_url: url }) });
});

router.post('/restaurant/ai-description', requireOwner, aiLimiter, async (req, res) => {
  const draft = str(req.body, 'description', { max: 1000, optional: true });
  res.json(await aiService.generateRestaurantDescription(req.user.restaurantId, draft));
});

// GET /admin/restaurant/qr?format=png|svg&download=1
router.get('/restaurant/qr', async (req, res) => {
  const format = req.query.format === 'svg' ? 'svg' : 'png';
  const qr = await restaurantService.qrCode(req.user.restaurantId, format);
  res.set('Content-Type', qr.contentType);
  res.set('X-Menu-Url', qr.url);
  if (req.query.download) res.attachment(`menuia-qr-${qr.slug}.${format}`);
  res.send(qr.body);
});

// Generic image upload for items/categories → { url }
router.post('/uploads', imageUpload, async (req, res) => {
  res.status(201).json({ url: await storeImage(req.user.restaurantId, req.file, 'item') });
});

export default router;
