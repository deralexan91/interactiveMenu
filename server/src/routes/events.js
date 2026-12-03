import express, { Router } from 'express';
import { eventsLimiter } from '../middleware/rateLimiter.js';
import { getRestaurantBySlug } from '../services/menuService.js';
import * as eventService from '../services/eventService.js';
import { badRequest } from '../utils/validators.js';

const router = Router({ mergeParams: true });

// navigator.sendBeacon can't send application/json cross-origin without a CORS
// preflight, so the client sends text/plain on page exit; accept both.
router.post('/events', eventsLimiter, express.text({ type: 'text/plain', limit: '64kb' }), async (req, res) => {
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      throw badRequest('JSON inválido');
    }
  }
  const restaurant = await getRestaurantBySlug(req.params.slug);
  const result = await eventService.ingest(restaurant.id, body);
  res.status(202).json(result);
});

export default router;
