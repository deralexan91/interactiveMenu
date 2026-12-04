// End-to-end API check against a running server (default http://localhost:3001).
// Usage: npm run smoke -w server   (needs `npm run db:seed` first)
import bcrypt from 'bcryptjs';
import pool from '../src/db/pool.js';

const BASE = process.env.SMOKE_URL || 'http://localhost:3001';
const API = `${BASE}/api/v1`;
const SLUG = 'el-fogon-ibague';
let passed = 0;
const failures = [];

async function call(method, path, { token, body, raw, headers = {} } = {}) {
  const res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
    method,
    headers: {
      ...(body !== undefined && !raw && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, data, headers: res.headers };
}

function check(name, cond, detail) {
  if (cond) passed += 1;
  else failures.push(`${name}${detail !== undefined ? ` → ${JSON.stringify(detail).slice(0, 300)}` : ''}`);
}

const allItems = (menu) => menu.categories.flatMap((c) => c.items);

// ── Public menu ───────────────────────────────────────────
const health = await call('GET', `${BASE}/health`);
check('health ok', health.status === 200 && health.data.db === 'ok', health.data);

const menu = await call('GET', `/${SLUG}/menu`);
check('menu 200', menu.status === 200, menu.status);
check('menu has 7 categories', menu.data.categories?.length === 7, menu.data.categories?.length);
check('menu has 29 items', allItems(menu.data).length === 29, allItems(menu.data).length);
check('menu hides password/owner data', !JSON.stringify(menu.data).includes('password'));

const breakfast = await call('GET', `/${SLUG}/menu?time=08:00`);
check('time=08:00 → desayunos, bebidas, postres', breakfast.data.categories.map((c) => c.slug).join() === 'desayunos,bebidas,postres', breakfast.data.categories.map((c) => c.slug));
const late = await call('GET', `/${SLUG}/menu?time=23:30`);
check('time=23:30 → bar open (window to 23:59), cena closed', late.data.categories.map((c) => c.slug).includes('bar') && !late.data.categories.some((c) => c.slug === 'cena'));

const noDairy = await call('GET', `/${SLUG}/menu?allergens=dairy,gluten`);
check('allergens filter hides dairy/gluten', allItems(noDairy.data).every((i) => !i.allergens.includes('dairy') && !i.allergens.includes('gluten')) && allItems(noDairy.data).length > 0);
const vegan = await call('GET', `/${SLUG}/menu?dietary=vegan`);
check('dietary=vegan only vegan', allItems(vegan.data).every((i) => i.dietary_tags.includes('vegan')) && allItems(vegan.data).length > 0);

const item = await call('GET', `/${SLUG}/item/tamal-tolimense`);
check('item detail', item.status === 200 && item.data.item.name === 'Tamal tolimense', item.data);
check('≤3 suggestions', item.data.suggestions.length <= 3);
check('unknown item 404', (await call('GET', `/${SLUG}/item/no-existe`)).status === 404);
check('unknown restaurant 404', (await call('GET', '/no-existe-xyz/menu')).status === 404);

const popular = await call('GET', `/${SLUG}/popular`);
check('popular ≤5', popular.status === 200 && popular.data.items.length <= 5, popular.data);

// ── Events ────────────────────────────────────────────────
const anItem = allItems(menu.data)[0];
const ev = await call('POST', `/${SLUG}/events`, {
  body: {
    session_id: 'smoke-session',
    device_type: 'mobile',
    events: [
      { event_type: 'menu_view' },
      { event_type: 'item_tap', item_id: anItem.id, metadata: { source: 'smoke' } },
      { event_type: 'item_tap', item_id: '00000000-0000-0000-0000-000000000000' }, // unknown id → nulled
      { event_type: 'hack' }, // dropped
    ],
  },
});
check('events json accepted 3 / dropped 1', ev.status === 202 && ev.data.accepted === 3 && ev.data.dropped === 1, ev.data);
const beacon = await call('POST', `/${SLUG}/events`, {
  raw: JSON.stringify([{ session_id: 'smoke-beacon', event_type: 'menu_view', device_type: 'desktop' }]),
  headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
});
check('sendBeacon text/plain accepted', beacon.status === 202 && beacon.data.accepted === 1, beacon.data);
check('empty batch 400', (await call('POST', `/${SLUG}/events`, { body: { events: [] } })).status === 400);

// ── Auth ──────────────────────────────────────────────────
check('"admin" is not a public slug', (await call('GET', '/admin/menu')).status === 401);
check('bad login 401', (await call('POST', '/admin/login', { body: { email: 'demo@menuia.co', password: 'wrong-pass' } })).status === 401);
const login = await call('POST', '/admin/login', { body: { email: 'DEMO@menuia.co', password: 'demo1234' } });
check('demo login', login.status === 200 && login.data.token, login.data);
const demo = login.data.token;
const me = await call('GET', '/admin/me', { token: demo });
check('me', me.data.user?.restaurant?.slug === SLUG, me.data);
check('no token 401', (await call('GET', '/admin/items')).status === 401);
check('bad token 401', (await call('GET', '/admin/items', { token: 'x.y.z' })).status === 401);

const stamp = Date.now();
const signup = await call('POST', '/admin/register', {
  body: { restaurant_name: 'Admin Smoke Café', city: 'Medellín', name: 'Prueba', email: `smoke${stamp}@example.com`, password: 'smoke-pass-1' },
});
check('signup creates restaurant', signup.status === 201 && signup.data.restaurant.slug.startsWith('admin-smoke-cafe-medellin'), signup.data);
const other = signup.data.token;
const otherRid = signup.data.restaurant?.id;
check('duplicate email 409', (await call('POST', '/admin/register', { body: { restaurant_name: 'X', name: 'X', email: `smoke${stamp}@example.com`, password: 'smoke-pass-1' } })).status === 409);
check('short password 400', (await call('POST', '/admin/register', { body: { restaurant_name: 'X', name: 'X', email: `x${stamp}@example.com`, password: '123' } })).status === 400);

const mgr = await call('POST', '/admin/register', { token: other, body: { name: 'Gerente', email: `mgr${stamp}@example.com`, password: 'manager-pass-1' } });
check('owner adds manager', mgr.status === 201 && mgr.data.user.role === 'manager', mgr.data);
const mgrLogin = await call('POST', '/admin/login', { body: { email: `mgr${stamp}@example.com`, password: 'manager-pass-1' } });
check('manager cannot edit restaurant', (await call('PUT', '/admin/restaurant', { token: mgrLogin.data.token, body: { name: 'Hack' } })).status === 403);
check('manager cannot add users', (await call('POST', '/admin/register', { token: mgrLogin.data.token, body: { name: 'X', email: `y${stamp}@example.com`, password: 'manager-pass-1' } })).status === 403);
check('slug "admin" rejected', (await call('PUT', '/admin/restaurant', { token: other, body: { slug: 'admin' } })).status === 400);
check('taken slug 409', (await call('PUT', '/admin/restaurant', { token: other, body: { slug: SLUG } })).status === 409);

// ── Tenant isolation ──────────────────────────────────────
check('new tenant sees 0 items', (await call('GET', '/admin/items', { token: other })).data.items?.length === 0);
check('cannot edit other tenant item', (await call('PUT', `/admin/items/${anItem.id}`, { token: other, body: { price: 1 } })).status === 404);
check('cannot delete other tenant item', (await call('DELETE', `/admin/items/${anItem.id}`, { token: other })).status === 404);

// ── Menu management (on the new tenant) ───────────────────
const cat = await call('POST', '/admin/categories', { token: other, body: { name: 'Cena tardía', time_available: { start: '20:00', end: '02:00' } } });
check('create category (crosses midnight)', cat.status === 201 && cat.data.category.slug === 'cena-tardia', cat.data);
const cat2 = await call('POST', '/admin/categories', { token: other, body: { name: 'Bebidas' } });
check('bad time window 400', (await call('POST', '/admin/categories', { token: other, body: { name: 'X', time_available: { start: '25:00', end: '1' } } })).status === 400);
const reorder = await call('PUT', '/admin/categories/reorder', { token: other, body: { ids: [cat2.data.category.id, cat.data.category.id] } });
check('reorder categories', reorder.data.categories?.[0]?.id === cat2.data.category.id, reorder.data);

const it1 = await call('POST', '/admin/items', { token: other, body: { category_id: cat.data.category.id, name: 'Arepa de choclo', price: 12000, allergens: ['dairy'], dietary_tags: ['vegetarian'] } });
check('create item', it1.status === 201 && it1.data.item.slug === 'arepa-de-choclo', it1.data);
const it2 = await call('POST', '/admin/items', { token: other, body: { category_id: cat2.data.category.id, name: 'Jugo de mora', price: 6000 } });
check('bad allergen 400', (await call('POST', '/admin/items', { token: other, body: { category_id: cat.data.category.id, name: 'X', price: 1, allergens: ['plutonio'] } })).status === 400);
check('item in foreign category 404', (await call('POST', '/admin/items', { token: other, body: { category_id: anItem.category_id, name: 'X', price: 1 } })).status === 404);
const upd = await call('PUT', `/admin/items/${it1.data.item.id}`, { token: other, body: { price: 13500, description: 'Con queso' } });
check('update item', upd.data.item?.price === 13500, upd.data);
const rec = await call('PUT', `/admin/items/${it1.data.item.id}`, { token: other, body: { is_recommended: true } });
check('mark item recommended', rec.data.item?.is_recommended === true, rec.data);
check('new item not recommended by default', it2.data.item.is_recommended === false, it2.data);
check('is_recommended must be boolean', (await call('PUT', `/admin/items/${it1.data.item.id}`, { token: other, body: { is_recommended: 'yes' } })).status === 400);
check('use AI without AI text 400', (await call('PUT', `/admin/items/${it1.data.item.id}`, { token: other, body: { use_ai_description: true } })).status === 400);

const rule = await call('POST', '/admin/cross-sells', { token: other, body: { source_item_id: it1.data.item.id, suggested_item_id: it2.data.item.id, suggestion_type: 'drink' } });
check('create cross-sell', rule.status === 201 && rule.data.rule.display_text === 'Acompáñalo con', rule.data);
check('self cross-sell 400', (await call('POST', '/admin/cross-sells', { token: other, body: { source_item_id: it1.data.item.id, suggested_item_id: it1.data.item.id } })).status === 400);
check('cross-tenant cross-sell 400', (await call('POST', '/admin/cross-sells', { token: other, body: { source_item_id: it1.data.item.id, suggested_item_id: anItem.id } })).status === 400);

const otherSlug = signup.data.restaurant.slug;
const otherMenu = await call('GET', `/${otherSlug}/menu`);
check('new tenant public menu reflects edits (cache invalidated)', allItems(otherMenu.data).length === 2 && otherMenu.data.cross_sells[it1.data.item.id]?.length === 1, otherMenu.data);
check('public menu exposes is_recommended', allItems(otherMenu.data).find((i) => i.id === it1.data.item.id)?.is_recommended === true);
const at1am = await call('GET', `/${otherSlug}/menu?time=01:00`);
check('midnight-crossing window open at 01:00', at1am.data.categories.some((c) => c.slug === 'cena-tardia'));

await call('DELETE', `/admin/items/${it2.data.item.id}`, { token: other });
check('delete item removes its rules', (await call('GET', '/admin/cross-sells', { token: other })).data.rules.length === 0);
check('delete category', (await call('DELETE', `/admin/categories/${cat.data.category.id}`, { token: other })).status === 204);

// ── Uploads, QR, AI ───────────────────────────────────────
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const form = new FormData();
form.append('image', new Blob([png], { type: 'image/png' }), 'logo.png');
const logo = await fetch(`${API}/admin/restaurant/logo`, { method: 'POST', headers: { Authorization: `Bearer ${other}` }, body: form }).then((r) => r.json());
check('logo upload', logo.restaurant?.logo_url?.includes('/uploads/'), logo);
if (logo.restaurant?.logo_url) check('uploaded file served', (await fetch(logo.restaurant.logo_url)).status === 200);
const badForm = new FormData();
badForm.append('image', new Blob(['hello'], { type: 'text/plain' }), 'x.txt');
check('non-image upload 400', (await fetch(`${API}/admin/uploads`, { method: 'POST', headers: { Authorization: `Bearer ${other}` }, body: badForm })).status === 400);

const qr = await call('GET', '/admin/restaurant/qr?format=png', { token: demo });
check('QR png', qr.status === 200 && qr.headers.get('content-type') === 'image/png' && qr.headers.get('x-menu-url').endsWith(`/${SLUG}`));
const qrSvg = await call('GET', '/admin/restaurant/qr?format=svg', { token: demo });
check('QR svg', qrSvg.status === 200 && Buffer.from(qrSvg.data).toString().includes('<svg'));

const ai = await call('POST', `/admin/items/${anItem.id}/ai-description`, { token: demo });
check('AI description (200 with key, 503 without)', [200, 503].includes(ai.status), ai.data);
if (ai.status === 200) check('AI text non-empty', ai.data.ai_description?.length > 10, ai.data);

// ── Dashboard ─────────────────────────────────────────────
const sum = await call('GET', '/admin/dashboard/summary', { token: demo });
check('summary', sum.status === 200 && typeof sum.data.today.views === 'number', sum.data);
const top = await call('GET', '/admin/dashboard/top-items?period=7d', { token: demo });
check('top items 10', top.data.items?.length === 10 && top.data.items[0].taps >= top.data.items[9].taps, top.data);
const bottom = await call('GET', '/admin/dashboard/bottom-items?period=30d', { token: demo });
check('bottom items include ignored dishes', bottom.data.items?.slice(0, 5).some((i) => ['Viudo de capaz', 'Canelazo', 'Achiras del Huila'].includes(i.name)), bottom.data.items?.map((i) => i.name));
const catsD = await call('GET', '/admin/dashboard/categories?period=7d', { token: demo });
check('categories stats', catsD.data.categories?.length === 7, catsD.data);
const peak = await call('GET', '/admin/dashboard/peak-hours?period=30d', { token: demo });
check('peak hours 24 buckets, lunch peak', peak.data.hours?.length === 24 && peak.data.hours[13].views > peak.data.hours[3].views, peak.data);
const trend = await call('GET', '/admin/dashboard/trends?period=30d', { token: demo });
check('trends 30 days', trend.data.series?.length === 30 && trend.data.series.some((d) => d.views > 0), trend.data);
const trendW = await call('GET', '/admin/dashboard/trends?period=30d&granularity=week', { token: demo });
check('trends weekly', trendW.data.series?.length >= 4 && trendW.data.series.length <= 6, trendW.data);
const sug = await call('GET', '/admin/dashboard/suggestions?period=30d', { token: demo });
check('suggestion stats', sug.data.totals?.shown > 0 && sug.data.totals.rate > 0 && sug.data.totals.rate < 1, sug.data.totals);
const custom = await call('GET', '/admin/dashboard/top-items?period=custom&from=2026-11-01&to=2026-11-15', { token: demo });
check('custom range', custom.status === 200, custom.data);
check('bad range 400', (await call('GET', '/admin/dashboard/top-items?period=custom&from=2026-11-15&to=2026-11-01', { token: demo })).status === 400);

// ── Platform admin ────────────────────────────────────────
const PA_EMAIL = 'smoke-platform@menuia.test';
await pool.query(
  `INSERT INTO platform_admins (email, password_hash, name) VALUES ($1, $2, 'Smoke')
   ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
  [PA_EMAIL, await bcrypt.hash('smoke-platform-1', 10)],
);
check('platform bad password 401', (await call('POST', '/platform/login', { body: { email: PA_EMAIL, password: 'nope-nope' } })).status === 401);
const paLogin = await call('POST', '/platform/login', { body: { email: PA_EMAIL, password: 'smoke-platform-1' } });
check('platform login', paLogin.status === 200 && paLogin.data.token, paLogin.data);
const pa = paLogin.data.token;
check('restaurant token rejected by platform', (await call('GET', '/platform/restaurants', { token: demo })).status === 401);
check('platform token rejected by restaurant panel', (await call('GET', '/admin/me', { token: pa })).status === 401);
check('platform without token 401', (await call('GET', '/platform/restaurants')).status === 401);

const plist = await call('GET', '/platform/restaurants', { token: pa });
const fogon = plist.data.restaurants?.find((r) => r.slug === SLUG);
check('platform lists restaurants', plist.status === 200 && fogon?.owner_email === 'demo@menuia.co' && fogon.items === 29, fogon);
check('platform list has activity', fogon?.views_30d > 0 && fogon.last_activity, fogon);

const imp = await call('POST', `/platform/restaurants/${fogon.id}/impersonate`, { token: pa });
check('impersonate', imp.status === 200 && imp.data.token, imp.data);
const impMe = await call('GET', '/admin/me', { token: imp.data.token });
check('impersonated panel session', impMe.data.user?.restaurant_id === fogon.id && impMe.data.user.impersonated === true, impMe.data);
check('normal session not impersonated', (await call('GET', '/admin/me', { token: demo })).data.user.impersonated === false);
check('impersonate unknown 404', (await call('POST', '/platform/restaurants/00000000-0000-4000-8000-000000000000/impersonate', { token: pa })).status === 404);

const created = await call('POST', '/platform/restaurants', {
  token: pa,
  body: { restaurant_name: 'Smoke Plataforma', city: 'Ibagué', owner_name: 'Dueña', owner_email: 'smoke-creada@menuia.test' },
});
check('platform creates restaurant + generated password', created.status === 201 && created.data.restaurant?.slug && created.data.password?.length === 12, created.data);
const createdLogin = await call('POST', '/admin/login', { body: { email: 'smoke-creada@menuia.test', password: created.data.password } });
check('created owner can log in', createdLogin.status === 200 && createdLogin.data.user?.role === 'owner', createdLogin.data);
check('created restaurant menu works', (await call('GET', `/${created.data.restaurant?.slug}/menu`)).status === 200);
const chosen = await call('POST', '/platform/restaurants', {
  token: pa,
  body: { restaurant_name: 'Smoke Clave', owner_name: 'X', owner_email: 'smoke-clave@menuia.test', password: 'clave-elegida-1' },
});
check('platform create with chosen password returns none', chosen.status === 201 && chosen.data.password === null, chosen.data);
check('platform create duplicate email 409', (await call('POST', '/platform/restaurants', {
  token: pa, body: { restaurant_name: 'Y', owner_name: 'Y', owner_email: 'smoke-creada@menuia.test' },
})).status === 409);
check('platform create short password 400', (await call('POST', '/platform/restaurants', {
  token: pa, body: { restaurant_name: 'Y', owner_name: 'Y', owner_email: 'smoke-corta@menuia.test', password: '123' },
})).status === 400);
check('restaurant token cannot create via platform', (await call('POST', '/platform/restaurants', {
  token: demo, body: { restaurant_name: 'Y', owner_name: 'Y', owner_email: 'smoke-hack@menuia.test' },
})).status === 401);

const doomed = await call('POST', '/admin/register', {
  body: { restaurant_name: 'Smoke Borrar', city: 'Ibagué', name: 'Borrar', email: 'smoke-borrar@menuia.test', password: 'smoke-pass-1' },
});
const doomedSlug = doomed.data.restaurant?.slug;
check('doomed restaurant menu works', (await call('GET', `/${doomedSlug}/menu`)).status === 200);
const del = await call('DELETE', `/platform/restaurants/${doomed.data.restaurant?.id}`, { token: pa });
check('platform delete', del.status === 200 && del.data.deleted?.slug === doomedSlug, del.data);
check('deleted restaurant menu 404', (await call('GET', `/${doomedSlug}/menu`)).status === 404);
check('deleted owner cannot log in', (await call('POST', '/admin/login', { body: { email: 'smoke-borrar@menuia.test', password: 'smoke-pass-1' } })).status === 401);
check('delete again 404', (await call('DELETE', `/platform/restaurants/${doomed.data.restaurant?.id}`, { token: pa })).status === 404);
check('reserved slug plataforma', !(await call('POST', '/admin/register', {
  body: { restaurant_name: 'Plataforma', name: 'X', email: 'smoke-plat@menuia.test', password: 'smoke-pass-1' },
})).data.restaurant?.slug.match(/^plataforma$/));

// ── Cleanup ───────────────────────────────────────────────
await pool.query("DELETE FROM restaurants WHERE id IN (SELECT restaurant_id FROM admin_users WHERE email LIKE 'smoke-%@menuia.test')");
await pool.query('DELETE FROM platform_admins WHERE email = $1', [PA_EMAIL]);
await pool.query('DELETE FROM restaurants WHERE id = $1', [otherRid]);
await pool.query("DELETE FROM events WHERE session_id IN ('smoke-session', 'smoke-beacon')");
await pool.end();

console.log(`\n${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log('  ✗', f);
process.exitCode = failures.length ? 1 : 0;
