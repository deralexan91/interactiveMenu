import { RESERVED_SLUGS } from '@menuia/shared';

/** "El Fogón Ibagueño" -> "el-fogon-ibagueno" */
export function slugify(text, maxLength = 80) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/**
 * Returns a slug not taken according to `exists(slug)` (async), appending -2, -3…
 * Reserved route words are never returned as-is.
 */
export async function uniqueSlug(base, exists) {
  let root = slugify(base) || 'item';
  if (RESERVED_SLUGS.includes(root)) root = `${root}-menu`;
  let candidate = root;
  for (let n = 2; await exists(candidate); n += 1) candidate = `${root}-${n}`;
  return candidate;
}
