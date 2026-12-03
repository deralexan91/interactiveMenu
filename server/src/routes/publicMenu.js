import { Router } from 'express';
import * as menuService from '../services/menuService.js';

const router = Router({ mergeParams: true });

// Short browser cache; the server-side cache (5 min) is invalidated on admin edits.
const shortCache = (res) => res.set('Cache-Control', 'public, max-age=30');

router.get('/menu', async (req, res) => {
  shortCache(res);
  res.json(await menuService.getMenu(req.params.slug, req.query));
});

router.get('/item/:itemSlug', async (req, res) => {
  shortCache(res);
  res.json(await menuService.getItem(req.params.slug, req.params.itemSlug));
});

router.get('/popular', async (req, res) => {
  shortCache(res);
  res.json({ items: await menuService.getPopular(req.params.slug) });
});

export default router;
