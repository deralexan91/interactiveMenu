import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { platformTokenStore, tokenStore } from '../services/api.js';
import * as platformService from '../services/platformService.js';
import { formatDate, formatNumber, formatRelative } from '../utils/formatters.js';
import { ToastProvider, useToast } from '../components/shared/Toast.jsx';
import LoadingSpinner from '../components/shared/LoadingSpinner.jsx';
import Modal from '../components/shared/Modal.jsx';
import Icon from '../components/shared/Icon.jsx';
import { FormError } from '../components/shared/AuthShell.jsx';

const DAY = 24 * 60 * 60 * 1000;
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function PlatformPage() {
  if (!platformTokenStore.get()) return <Navigate to="/plataforma/login" replace />;
  return (
    <ToastProvider>
      <Platform />
    </ToastProvider>
  );
}

function Platform() {
  const navigate = useNavigate();
  const toast = useToast();
  const [admin, setAdmin] = useState(null);
  const [restaurants, setRestaurants] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [entering, setEntering] = useState(null);
  const [creating, setCreating] = useState(false);

  const logout = useCallback(() => {
    platformTokenStore.clear();
    navigate('/plataforma/login', { replace: true });
  }, [navigate]);

  const load = useCallback(async () => {
    try {
      const [me, list] = await Promise.all([platformService.me(), platformService.listRestaurants()]);
      setAdmin(me);
      setRestaurants(list);
      setError('');
    } catch (err) {
      if (err.status === 401) logout();
      else setError(err.message);
    }
  }, [logout]);

  useEffect(() => {
    document.title = 'Plataforma · MenuIA';
    load();
  }, [load]);

  const shown = useMemo(() => {
    const q = fold(search.trim());
    if (!restaurants || !q) return restaurants;
    return restaurants.filter((r) => fold(`${r.name} ${r.slug} ${r.city} ${r.owner_name} ${r.owner_email}`).includes(q));
  }, [restaurants, search]);

  async function enter(restaurant) {
    setEntering(restaurant.id);
    try {
      tokenStore.set(await platformService.impersonate(restaurant.id));
      window.location.assign('/admin/dashboard'); // full load so the panel starts with the new session
    } catch (err) {
      toast(err.message, 'error');
      setEntering(null);
    }
  }

  async function confirmDelete() {
    const restaurant = toDelete;
    try {
      await platformService.deleteRestaurant(restaurant.id);
      setRestaurants((list) => list.filter((r) => r.id !== restaurant.id));
      setToDelete(null);
      toast(`«${restaurant.name}» eliminado`);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 lg:px-8">
          <img src="/favicon.svg" alt="" className="size-7" />
          <p className="min-w-0 flex-1 font-bold">
            MenuIA <span className="font-normal text-ink-mute">· Plataforma</span>
          </p>
          {admin && <span className="hidden truncate text-sm text-ink-soft sm:inline">{admin.name}</span>}
          <button type="button" onClick={logout} className="btn-ghost btn-sm">
            <Icon name="logout" size={16} />
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold lg:text-2xl">Restaurantes</h1>
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={18} />
            Nuevo restaurante
          </button>
        </div>

        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-danger-bg px-4 py-3 text-sm text-danger">
            {error}
            <button type="button" className="btn-secondary btn-sm" onClick={load}>
              Reintentar
            </button>
          </div>
        )}

        {!restaurants ? (
          !error && <LoadingSpinner />
        ) : (
          <>
            <Totals restaurants={restaurants} />

            <div className="relative max-w-md">
              <label htmlFor="platform-search" className="sr-only">
                Buscar restaurante
              </label>
              <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-mute" />
              <input
                id="platform-search"
                type="search"
                className="field pl-10"
                placeholder="Buscar por nombre, ciudad o correo"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {shown.length === 0 ? (
              <p className="py-12 text-center text-ink-soft">
                {restaurants.length ? 'Ningún restaurante coincide con la búsqueda.' : 'Todavía no hay restaurantes registrados.'}
              </p>
            ) : (
              <ul className="space-y-3">
                {shown.map((r) => (
                  <RestaurantRow
                    key={r.id}
                    restaurant={r}
                    entering={entering === r.id}
                    onEnter={() => enter(r)}
                    onDelete={() => setToDelete(r)}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      <DeleteDialog restaurant={toDelete} onCancel={() => setToDelete(null)} onConfirm={confirmDelete} />
      {creating && <CreateDialog onClose={() => setCreating(false)} onCreated={load} onEnter={enter} />}
    </div>
  );
}

function Totals({ restaurants }) {
  const now = Date.now();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const tiles = [
    ['Restaurantes', restaurants.length],
    ['Nuevos este mes', restaurants.filter((r) => new Date(r.created_at) >= monthStart).length],
    ['Activos (7 días)', restaurants.filter((r) => r.last_activity && now - new Date(r.last_activity) < 7 * DAY).length],
    ['Escaneos (30 días)', restaurants.reduce((n, r) => n + r.views_30d, 0)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map(([label, value]) => (
        <div key={label} className="card p-4">
          <dt className="text-sm text-ink-soft">{label}</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums">{formatNumber(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function RestaurantRow({ restaurant: r, entering, onEnter, onDelete }) {
  return (
    <li className="card flex flex-col gap-4 p-4 lg:flex-row lg:items-center">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">{r.name}</h2>
          {!r.is_active && <span className="rounded-full bg-fill px-2 py-0.5 text-xs font-semibold text-ink-soft">Suspendido</span>}
        </div>
        <p className="truncate text-sm text-ink-soft">
          {[r.city, r.owner_name, r.owner_email].filter(Boolean).join(' · ') || 'Sin propietario'}
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-mute">
          <span>{formatNumber(r.items)} platos</span>
          <span>{formatNumber(r.users)} {r.users === 1 ? 'usuario' : 'usuarios'}</span>
          <span>{formatNumber(r.views_30d)} escaneos en 30 días</span>
          <span>{r.last_activity ? `Última visita ${formatRelative(r.last_activity)}` : 'Sin visitas'}</span>
          <span>Alta {formatDate(r.created_at)}</span>
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`/${r.slug}`} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
          <Icon name="external" size={14} />
          Ver menú
        </a>
        <button type="button" className="btn-primary btn-sm" onClick={onEnter} disabled={entering}>
          <Icon name="arrowRight" size={14} />
          {entering ? 'Entrando…' : 'Entrar al panel'}
        </button>
        <button type="button" className="btn-danger btn-sm" onClick={onDelete}>
          <Icon name="trash" size={14} />
          Eliminar
        </button>
      </div>
    </li>
  );
}

const EMPTY_RESTAURANT = { restaurant_name: '', city: '', owner_name: '', owner_email: '', password: '' };

/** Create a restaurant + owner. After saving, shows the access data once (with the generated password). */
function CreateDialog({ onClose, onCreated, onEnter }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_RESTAURANT);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = { ...form, city: form.city.trim() || undefined, password: form.password || undefined };
      setResult(await platformService.createRestaurant(body));
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const loginUrl = `${window.location.origin}/admin/login`;
  const accessText = result
    ? [
        `Restaurante: ${result.restaurant.name}`,
        `Menú: ${window.location.origin}/${result.restaurant.slug}`,
        `Panel: ${loginUrl}`,
        `Correo: ${result.owner.email}`,
        ...(result.password ? [`Contraseña: ${result.password}`] : []),
      ].join('\n')
    : '';

  async function copy() {
    try {
      await navigator.clipboard.writeText(accessText);
      toast('Datos de acceso copiados');
    } catch {
      toast('No se pudo copiar; selecciona el texto a mano', 'error');
    }
  }

  if (result) {
    return (
      <Modal
        open
        title="Restaurante creado"
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => onEnter(result.restaurant)}>
              <Icon name="arrowRight" size={16} />
              Entrar al panel
            </button>
            <button type="button" className="btn-primary" onClick={onClose}>
              Listo
            </button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <p>
            <strong>{result.restaurant.name}</strong> ya está activo. Pásale estos datos al propietario:
          </p>
          <pre className="overflow-x-auto rounded-md bg-fill px-3 py-2 font-mono text-[13px] whitespace-pre-wrap">{accessText}</pre>
          <button type="button" className="btn-secondary btn-sm" onClick={copy}>
            <Icon name="check" size={14} />
            Copiar datos de acceso
          </button>
          {result.password && (
            <p className="rounded-md bg-hot-bg px-3 py-2 text-hot">
              La contraseña generada solo se muestra ahora: cópiala antes de cerrar.
            </p>
          )}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      title="Nuevo restaurante"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" form="create-restaurant" className="btn-primary" disabled={busy}>
            {busy ? 'Creando…' : 'Crear restaurante'}
          </button>
        </>
      }
    >
      <form id="create-restaurant" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-name" className="field-label">Nombre del restaurante</label>
            <input id="new-name" required maxLength={255} className="field" value={form.restaurant_name} onChange={set('restaurant_name')} />
          </div>
          <div>
            <label htmlFor="new-city" className="field-label">Ciudad (opcional)</label>
            <input id="new-city" maxLength={100} className="field" value={form.city} onChange={set('city')} />
          </div>
          <div>
            <label htmlFor="new-owner" className="field-label">Nombre del propietario</label>
            <input id="new-owner" required maxLength={255} className="field" value={form.owner_name} onChange={set('owner_name')} />
          </div>
          <div>
            <label htmlFor="new-email" className="field-label">Correo del propietario</label>
            <input id="new-email" required type="email" autoComplete="off" className="field" value={form.owner_email} onChange={set('owner_email')} />
          </div>
        </div>
        <div>
          <label htmlFor="new-pass" className="field-label">Contraseña (opcional)</label>
          <input
            id="new-pass"
            type="text"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            className="field"
            value={form.password}
            onChange={set('password')}
            aria-describedby="new-pass-help"
          />
          <p id="new-pass-help" className="mt-1 text-sm text-ink-mute">
            Déjala vacía y se generará una segura. Con ese correo y contraseña el dueño entra a su panel.
          </p>
        </div>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

function DeleteDialog({ restaurant, onCancel, onConfirm }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTyped('');
    setBusy(false);
  }, [restaurant?.id]);

  const matches = restaurant && fold(typed.trim()) === fold(restaurant.name.trim());

  async function submit(e) {
    e.preventDefault();
    if (!matches) return;
    setBusy(true);
    await onConfirm();
    setBusy(false);
  }

  return (
    <Modal
      open={Boolean(restaurant)}
      title="Eliminar restaurante"
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" form="delete-restaurant" className="btn-danger-solid" disabled={!matches || busy}>
            {busy ? 'Eliminando…' : 'Eliminar para siempre'}
          </button>
        </>
      }
    >
      {restaurant && (
        <form id="delete-restaurant" onSubmit={submit} className="space-y-4 text-sm">
          <p>
            Se borrará <strong>{restaurant.name}</strong> con todo su contenido: {formatNumber(restaurant.items)} platos, sus categorías y
            sugerencias, {formatNumber(restaurant.users)} {restaurant.users === 1 ? 'usuario' : 'usuarios'}, la analítica y las fotos. Su menú
            y su código QR dejarán de funcionar.
          </p>
          <p className="rounded-md bg-danger-bg px-3 py-2 font-medium text-danger">Esto no se puede deshacer.</p>
          <div>
            <label htmlFor="confirm-name" className="field-label">
              Escribe <strong>{restaurant.name}</strong> para confirmar
            </label>
            <input id="confirm-name" className="field" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
        </form>
      )}
    </Modal>
  );
}
