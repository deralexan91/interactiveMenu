// Redis wrapper with an in-memory fallback. With REDIS_URL empty (local dev, single
// instance) the in-memory map is used; if Redis errors at runtime we degrade to it too.
import config from '../config.js';

const memory = new Map(); // key -> { value, expires }
let redis = null;

export async function initCache() {
  if (!config.redisUrl) {
    console.log('[cache] REDIS_URL empty — using in-memory cache');
    return;
  }
  try {
    const { createClient } = await import('redis');
    redis = createClient({ url: config.redisUrl, socket: { reconnectStrategy: (n) => Math.min(n * 500, 5000) } });
    redis.on('error', (err) => console.error('[cache] redis error:', err.message));
    await redis.connect();
    console.log('[cache] connected to Redis');
  } catch (err) {
    console.error('[cache] Redis unavailable, falling back to memory:', err.message);
    redis = null;
  }
}

export async function get(key) {
  if (redis?.isReady) {
    try {
      const raw = await redis.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      /* fall through to memory */
    }
  }
  const hit = memory.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    memory.delete(key);
    return null;
  }
  return hit.value;
}

export async function set(key, value, ttlSeconds = 300) {
  if (redis?.isReady) {
    try {
      await redis.setEx(key, ttlSeconds, JSON.stringify(value));
      return;
    } catch {
      /* fall through to memory */
    }
  }
  memory.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
}

export async function del(...keys) {
  keys.forEach((k) => memory.delete(k));
  if (redis?.isReady && keys.length) {
    try {
      await redis.del(keys);
    } catch {
      /* ignore */
    }
  }
}

export const isRedis = () => Boolean(redis?.isReady);

export async function closeCache() {
  if (redis?.isOpen) await redis.quit();
}
