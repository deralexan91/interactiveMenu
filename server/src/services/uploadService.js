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

async function toSupabase(key, file) {
  const url = `${config.supabaseUrl}/storage/v1/object/${config.supabaseBucket}/${key}`;
  const secret = config.supabaseServiceKey;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      // New secret keys (sb_secret_…) are not JWTs and go in `apikey` only; legacy service_role JWTs also need Bearer.
      ...(secret.startsWith('eyJ') && { Authorization: `Bearer ${secret}` }),
      apikey: secret,
      'Content-Type': file.mimetype,
      'x-upsert': 'true',
    },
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

/** Stores the multer file under <restaurantId>/<kind>-<random>.<ext> and returns its public URL. */
export async function storeImage(restaurantId, file, kind = 'img') {
  if (!file) throw new HttpError(400, 'Adjunta una imagen en el campo "image"');
  const key = `${restaurantId}/${kind}-${crypto.randomBytes(8).toString('hex')}.${TYPES[file.mimetype]}`;
  if (config.supabaseUrl && config.supabaseServiceKey) return toSupabase(key, file);
  if (config.cloudinaryUrl) return toCloudinary(key, file);
  if (config.isProd) throw new HttpError(503, 'Configura Supabase Storage o Cloudinary para subir imágenes');
  return toDisk(key, file);
}
