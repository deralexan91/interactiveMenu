// Image uploads. Provider by env: Supabase Storage > Cloudinary > local disk (dev).
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import config from '../config.js';
import { HttpError } from '../utils/validators.js';

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    TYPES[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Solo se admiten imágenes JPG, PNG o WebP')),
}).single('image');

// New secret keys (sb_secret_…) are not JWTs and go in `apikey` only; legacy service_role JWTs also need Bearer.
const supabaseHeaders = () => {
  const secret = config.supabaseServiceKey;
  return { ...(secret.startsWith('eyJ') && { Authorization: `Bearer ${secret}` }), apikey: secret, 'Content-Type': 'application/json' };
};

async function toSupabase(key, file) {
  const url = `${config.supabaseUrl}/storage/v1/object/${config.supabaseBucket}/${key}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...supabaseHeaders(), 'Content-Type': file.mimetype, 'x-upsert': 'true' },
    body: file.buffer,
  });
  if (!res.ok) throw new HttpError(502, `No se pudo subir la imagen (${res.status})`);
  return `${config.supabaseUrl}/storage/v1/object/public/${config.supabaseBucket}/${key}`;
}

async function toCloudinary(key, file) {
  const { username: apiKey, password: apiSecret, hostname: cloud } = new URL(config.cloudinaryUrl);
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = key.replace(/\.[a-z]+$/, '');
  const signature = crypto
    .createHash('sha1')
    .update(`public_id=${publicId}&timestamp=${timestamp}${decodeURIComponent(apiSecret)}`)
    .digest('hex');
  const form = new FormData();
  form.append('file', `data:${file.mimetype};base64,${file.buffer.toString('base64')}`);
  form.append('api_key', decodeURIComponent(apiKey));
  form.append('timestamp', String(timestamp));
  form.append('public_id', publicId);
  form.append('signature', signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) throw new HttpError(502, 'No se pudo subir la imagen a Cloudinary');
  return data.secure_url;
}

async function toDisk(key, file) {
  const target = path.join(UPLOAD_DIR, key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, file.buffer);
  return `${config.publicApiUrl}/uploads/${key}`;
}

/**
 * Best-effort removal of every image under <restaurantId>/ (used when a restaurant is deleted).
 * Returns the number of files removed; never throws, so a storage hiccup can't block the deletion.
 * Cloudinary uploads are not removed (delete them from the Cloudinary console if used).
 */
export async function removeRestaurantImages(restaurantId) {
  try {
    if (config.supabaseUrl && config.supabaseServiceKey) {
      const base = `${config.supabaseUrl}/storage/v1/object`;
      const list = await fetch(`${base}/list/${config.supabaseBucket}`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify({ prefix: restaurantId, limit: 1000 }),
      }).then((r) => (r.ok ? r.json() : []));
      const prefixes = list.filter((f) => f.id).map((f) => `${restaurantId}/${f.name}`);
      if (!prefixes.length) return 0;
      const res = await fetch(`${base}/${config.supabaseBucket}`, {
        method: 'DELETE',
        headers: supabaseHeaders(),
        body: JSON.stringify({ prefixes }),
      });
      return res.ok ? prefixes.length : 0;
    }
    const dir = path.join(UPLOAD_DIR, restaurantId);
    const files = await fs.readdir(dir).catch(() => []);
    await fs.rm(dir, { recursive: true, force: true });
    return files.length;
  } catch (err) {
    console.error(`[upload] could not remove images of ${restaurantId}:`, err.message);
    return 0;
  }
}

/** Stores the multer file under <restaurantId>/<kind>-<random>.<ext> and returns its public URL. */
export async function storeImage(restaurantId, file, kind = 'img') {
  if (!file) throw new HttpError(400, 'Adjunta una imagen en el campo "image"');
  const key = `${restaurantId}/${kind}-${crypto.randomBytes(8).toString('hex')}.${TYPES[file.mimetype]}`;
  if (config.supabaseUrl && config.supabaseServiceKey) return toSupabase(key, file);
  if (config.cloudinaryUrl) return toCloudinary(key, file);
  if (config.isProd) throw new HttpError(503, 'Configura Supabase Storage o Cloudinary para subir imágenes');
  return toDisk(key, file);
}
