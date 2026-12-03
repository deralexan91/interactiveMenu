import { Router } from 'express';
import { SUGGESTION_TYPE_LIST } from '@menuia/shared';
import * as crossSell from '../services/crossSellService.js';
import { str, num, bool, assertUuid, badRequest } from '../utils/validators.js';

const router = Router();
const rid = (req) => req.user.restaurantId;

function fields(b, partial) {
  const type = b.suggestion_type;
  if (type !== undefined && !SUGGESTION_TYPE_LIST.includes(type)) throw badRequest('Tipo de sugerencia inválido');
  return {
    source_item_id: b.source_item_id === undefined && partial ? undefined : assertUuid(b.source_item_id, 'El plato origen'),
    suggested_item_id: b.suggested_item_id === undefined && partial ? undefined : assertUuid(b.suggested_item_id, 'El plato sugerido'),
    suggestion_type: type,
    display_text: str(b, 'display_text', { optional: true }),
    priority: num(b, 'priority', { min: 0, max: 1000, integer: true, optional: true, label: 'La prioridad' }),
    is_active: bool(b, 'is_active'),
  };
}

router.get('/cross-sells', async (req, res) => {
  res.json({ rules: await crossSell.list(rid(req)) });
});

router.post('/cross-sells', async (req, res) => {
  res.status(201).json({ rule: await crossSell.create(rid(req), fields(req.body, false)) });
});

router.put('/cross-sells/:id', async (req, res) => {
  res.json({ rule: await crossSell.update(rid(req), assertUuid(req.params.id), fields(req.body, true)) });
});

router.delete('/cross-sells/:id', async (req, res) => {
  await crossSell.remove(rid(req), assertUuid(req.params.id));
  res.status(204).end();
});

export default router;
