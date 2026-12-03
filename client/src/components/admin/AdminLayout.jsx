import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.jsx';
import { tokenStore } from '../../services/api.js';
import { ToastProvider } from '../shared/Toast.jsx';
import Icon from '../shared/Icon.jsx';

const NAV = [
  { to: '/admin/dashboard', label: 'Analítica', icon: 'chart' },
  { to: '/admin/menu', label: 'Menú', icon: 'menu' },
  { to: '/admin/ajustes', label: 'Ajustes', icon: 'settings' },
];

/** Admin shell: sidebar on desktop, top bar + bottom tabs on mobile. */
export default function AdminLayout({ title, actions, children }) {
  const { user, logout } = useAuth();
  const restaurant = user?.restaurant;

  function backToPlatform() {
    tokenStore.clear();
    window.location.assign('/plataforma');
  }

  return (
    <ToastProvider>
      {user?.impersonated && (
        <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-ai px-4 py-2 text-center text-sm text-white">
          <span>
            Modo administrador: estás en el panel de <strong>{restaurant?.name}</strong>.
          </span>
          <button type="button" onClick={backToPlatform} className="rounded-md bg-white/15 px-2.5 py-1 font-semibold hover:bg-white/25">
            Volver a la plataforma
          </button>
        </div>
      )}
      <div className="min-h-dvh lg:flex">
        <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
          <div className="flex items-center gap-2 px-5 py-5">
            <img src="/favicon.svg" alt="" className="size-7" />
            <span className="font-bold">MenuIA</span>
          </div>
          <nav aria-label="Panel" className="flex-1 space-y-1 px-3">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-fill text-ink' : 'text-ink-soft hover:bg-fill hover:text-ink'}`
                }
              >
                <Icon name={n.icon} size={18} />
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-line p-4 text-sm">
            <p className="truncate font-semibold">{restaurant?.name}</p>
            <p className="truncate text-ink-mute">{user?.name} · {user?.role === 'owner' ? 'Propietario' : 'Gerente'}</p>
            <button type="button" onClick={logout} className="btn-ghost -ml-2 mt-2 px-2">
              <Icon name="logout" size={16} />
              Cerrar sesión
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1 pb-20 lg:pb-0">
          <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 lg:px-8">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-ink-mute lg:hidden">{restaurant?.name}</p>
                <h1 className="truncate text-lg font-bold lg:text-xl">{title}</h1>
              </div>
              {actions}
              {restaurant?.slug && (
                <a href={`/${restaurant.slug}`} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
                  <Icon name="external" size={14} />
                  <span className="hidden sm:inline">Ver menú</span>
                </a>
              )}
              <button type="button" onClick={logout} className="btn-ghost p-2 lg:hidden" aria-label="Cerrar sesión">
                <Icon name="logout" size={18} />
              </button>
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-6 lg:px-8">{children}</main>
        </div>

        <nav aria-label="Panel" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${isActive ? 'text-ink' : 'text-ink-mute'}`}
            >
              <Icon name={n.icon} size={20} />
              {n.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </ToastProvider>
  );
}
