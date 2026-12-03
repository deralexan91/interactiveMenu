// Claude API integration: appetising Spanish menu descriptions (max 2 sentences).
import Anthropic from '@anthropic-ai/sdk';
import config from '../config.js';
import { query } from '../db/pool.js';
import { HttpError, notFound } from '../utils/validators.js';
import { invalidateMenu } from './menuService.js';

let client = null;
function getClient() {
  if (!config.anthropicApiKey) {
    throw new HttpError(503, 'La IA no está configurada (falta ANTHROPIC_API_KEY en el servidor)');
  }
  client ||= new Anthropic({ apiKey: config.anthropicApiKey, maxRetries: 2, timeout: 60_000 });
  return client;
}

const SYSTEM = `Eres un copywriter gastronómico colombiano. Reescribes descripciones de menú para que sean apetitosas, cortas (máximo 2 frases) y naturales, en español de Colombia.
Reglas:
- No inventes ingredientes, porciones ni técnicas que no estén en la información dada.
- Nada de exageraciones vacías ("el mejor del mundo") ni signos de exclamación.
- Responde solo con la descripción final, sin comillas ni comentarios.`;

function buildPrompt(restaurant, item) {
  return [
    `Restaurante tipo: ${restaurant.cuisine_type || 'restaurante colombiano'}${restaurant.city ? ` en ${restaurant.city}` : ''}.`,
    `Categoría: ${item.category_name}.`,
    `Plato: ${item.name}.`,
    `Descripción original: ${item.description?.trim() || '(sin descripción, usa solo el nombre del plato)'}`,
  ].join('\n');
}

async function describe(restaurant, item) {
  const response = await getClient().beta.messages.create({
    model: config.claudeModel,
    max_tokens: 2000,
    output_config: { effort: 'low' },
    // Re-run declined requests on Anthropic's recommended fallback model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [{ role: 'user', content: buildPrompt(restaurant, item) }],
  });
  if (response.stop_reason === 'refusal') throw new HttpError(422, 'La IA no pudo generar esta descripción');
  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim()
    .replace(/^["«“]|["»”]$/g, '');
  if (!text) throw new HttpError(502, 'La IA devolvió una respuesta vacía, intenta de nuevo');
  return text;
}

function translate(err) {
  if (err instanceof HttpError) return err;
  if (err instanceof Anthropic.AuthenticationError) return new HttpError(503, 'La clave de la API de Claude no es válida');
  if (err instanceof Anthropic.RateLimitError) return new HttpError(429, 'La IA está ocupada, intenta en un minuto');
  if (err instanceof Anthropic.APIError) return new HttpError(502, `Error de la IA: ${err.message}`);
  return err;
}

async function context(restaurantId) {
  const { rows: [r] } = await query('SELECT name, cuisine_type, city FROM restaurants WHERE id = $1', [restaurantId]);
  return r;
}

const ITEM_SQL = `SELECT i.id, i.name, i.description, i.ai_description, c.name AS category_name
  FROM menu_items i JOIN categories c ON c.id = i.category_id
  WHERE i.restaurant_id = $1 AND i.deleted_at IS NULL`;

/** Preview only — the admin confirms by saving ai_description + use_ai_description. */
export async function generateForItem(restaurantId, itemId) {
  const { rows: [item] } = await query(`${ITEM_SQL} AND i.id = $2`, [restaurantId, itemId]);
  if (!item) throw notFound('Plato no encontrado');
  try {
    return { item_id: item.id, ai_description: await describe(await context(restaurantId), item) };
  } catch (err) {
    throw translate(err);
  }
}

/**
 * Onboarding bulk generation. Saves results and switches those items to the AI text.
 * overwrite=false only fills items without an ai_description. Runs 3 requests at a time.
 */
export async function generateBulk(restaurantId, { overwrite = false, itemIds } = {}) {
  getClient();
  let sql = ITEM_SQL;
  const params = [restaurantId];
  if (!overwrite) sql += ' AND i.ai_description IS NULL';
  if (itemIds?.length) {
    params.push(itemIds);
    sql += ` AND i.id = ANY($${params.length}::uuid[])`;
  }
  const { rows: items } = await query(`${sql} ORDER BY c.display_order, i.display_order LIMIT 200`, params);
  const restaurant = await context(restaurantId);
  const results = [];
  const queue = [...items];

  async function worker() {
    while (queue.length) {
      const item = queue.shift();
      try {
        const text = await describe(restaurant, item);
        await query(
          'UPDATE menu_items SET ai_description = $1, use_ai_description = true WHERE id = $2 AND restaurant_id = $3',
          [text, item.id, restaurantId],
        );
        results.push({ item_id: item.id, name: item.name, ai_description: text });
      } catch (err) {
        results.push({ item_id: item.id, name: item.name, error: translate(err).message });
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  if (results.some((r) => !r.error)) await invalidateMenu(restaurantId);
  return {
    total: items.length,
    generated: results.filter((r) => !r.error).length,
    failed: results.filter((r) => r.error).length,
    results,
  };
}

/** Restaurant description ("AI-enhanced on creation"). Preview only. */
export async function generateRestaurantDescription(restaurantId, draft) {
  const r = await context(restaurantId);
  try {
    const response = await getClient().beta.messages.create({
      model: config.claudeModel,
      max_tokens: 2000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM.replace('descripciones de menú', 'la presentación de un restaurante'),
      messages: [{
        role: 'user',
        content: `Restaurante: ${r.name}. Tipo: ${r.cuisine_type || 'restaurante colombiano'}. Ciudad: ${r.city || 'Colombia'}.\nTexto original: ${draft || '(sin texto)'}`,
      }],
    });
    if (response.stop_reason === 'refusal') throw new HttpError(422, 'La IA no pudo generar esta descripción');
    return { description: response.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim() };
  } catch (err) {
    throw translate(err);
  }
}
