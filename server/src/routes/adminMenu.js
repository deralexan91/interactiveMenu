import { Router } from 'express';
import { ALLERGEN_KEYS, DIETARY_KEYS } from '@menuia/shared';
import { aiLimiter } from '../middleware/rateLimiter.js';
import * as menu from '../services/adminMenuService.js';
import * as aiService from '../services/aiService.js';
import { str, num, bool, stringList, timeWindow, assertUuid, isUuid, badRequest } from '../utils/validators.js';

const router = Router();
const rid = (req) => req.user.restaurantId;

function idList(body) {
  const ids = body?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every(isUuid)) throw badRequest('ids debe ser una lista de ids');
  return ids;
}

// ── Categories ─────────────────────────────────────────────
function categoryFields(b, partial) {
  return {
    name: str(b, 'name', { optional: partial, label: 'El nombre' }),
    time_available: timeWindow(b),
    image_url: str(b, 'image_url', { max: 1000, optional: true }),
    is_active: bool(b, 'is_active'),
  };
}

router.get('/categories', async (req, res) => {
  res.json({ categories: await menu.listCategories(rid(req)) });
});

router.post('/categories', async (req, res) => {
  res.status(201).json({ category: await menu.createCategory(rid(req), categoryFields(req.body, false)) });
});

// Declared before /:id so "reorder" isn't parsed as an id.
router.put('/categories/reorder', async (req, res) => {
  res.json({ categories: await menu.reorderCategories(rid(req), idList(req.body)) });
});

router.put('/categories/:id', async (req, res) => {
  const fields = categoryFields(req.body, true);
  if (fields.name === null) throw badRequest('El nombre es obligatorio');
  res.json({ category: await menu.updateCategory(rid(req), assertUuid(req.params.id), fields) });
});

router.delete('/categories/:id', async (req, res) => {
  await menu.deleteCategory(rid(req), assertUuid(req.params.id));
  res.status(204).end();
});

// ── Items ──────────────────────────────────────────────────
function itemFields(b, partial) {
  const f = {
    category_id: b.category_id === undefined && partial ? undefined : assertUuid(b.category_id, 'La categoría'),
    name: str(b, 'name', { optional: partial, label: 'El nombre' }),
    description: str(b, 'description', { max: 1000, optional: true }),
    ai_description: str(b, 'ai_description', { max: 1000, optional: true }),
    use_ai_description: bool(b, 'use_ai_description'),
    price: num(b, 'price', { min: 0, max: 100_000_000, optional: partial, label: 'El precio' }),
    image_url: str(b, 'image_url', { max: 1000, optional: true }),
    allergens: stringList(b, 'allergens', ALLERGEN_KEYS),
    dietary_tags: stringList(b, 'dietary_tags', DIETARY_KEYS),
    is_active: bool(b, 'is_active'),
    is_recommended: bool(b, 'is_recommended'),
  };
  if (f.name === null) throw badRequest('El nombre es obligatorio');
  if (f.ai_description === null && f.use_ai_description === undefined) f.use_ai_description = false;
  return f;
}

router.get('/items', async (req, res) => {
  const category_id = isUuid(req.query.category_id) ? req.query.category_id : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : undefined;
  res.json({ items: await menu.listItems(rid(req), { category_id, search }) });
});

router.post('/items', async (req, res) => {
  res.status(201).json({ item: await menu.createItem(rid(req), itemFields(req.body, false)) });
});

router.put('/items/reorder', async (req, res) => {
  await menu.reorderItems(rid(req), idList(req.body));
  res.status(204).end();
});

// Bulk AI (onboarding): { overwrite?: boolean, ids?: uuid[] }
router.post('/items/ai-descriptions', aiLimiter, async (req, res) => {
  const ids = req.body?.ids === undefined ? undefined : idList(req.body);
  res.json(await aiService.generateBulk(rid(req), { overwrite: req.body?.overwrite === true, itemIds: ids }));
});

router.get('/items/:id', async (req, res) => {
  res.json({ item: await menu.getItem(rid(req), assertUuid(req.params.id)) });
});

router.put('/items/:id', async (req, res) => {
  res.json({ item: await menu.updateItem(rid(req), assertUuid(req.params.id), itemFields(req.body, true)) });
});

router.delete('/items/:id', async (req, res) => {
  await menu.deleteItem(rid(req), assertUuid(req.params.id));
  res.status(204).end();
});

// Single AI description → preview (not saved until the admin confirms with PUT).
router.post('/items/:id/ai-description', aiLimiter, async (req, res) => {
  res.json(await aiService.generateForItem(rid(req), assertUuid(req.params.id)));
});

export default router;
