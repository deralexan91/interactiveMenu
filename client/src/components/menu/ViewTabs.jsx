import Icon from '../shared/Icon.jsx';

/** "Menú | Mi orden" switch at the top of the sticky bar. */
export default function ViewTabs({ view, count, search, onChange }) {
  const tab = (active) =>
    `flex items-center justify-center gap-2 rounded-md py-2 text-sm font-semibold transition-colors ${
      active ? 'bg-surface text-ink shadow-sm' : 'text-ink-mute hover:text-ink'
    }`;

  function go(e, next) {
    e.preventDefault();
    onChange(next);
  }

  return (
    <nav aria-label="Secciones" className="mb-1 grid grid-cols-2 gap-1 rounded-lg bg-fill p-1">
      <a href={search || '?'} onClick={(e) => go(e, 'menu')} aria-current={view === 'menu' ? 'page' : undefined} className={tab(view === 'menu')}>
        <Icon name="menu" size={16} />
        Menú
      </a>
      <a
        href={`${search}#orden`}
        onClick={(e) => go(e, 'order')}
        aria-current={view === 'order' ? 'page' : undefined}
        className={tab(view === 'order')}
      >
        <Icon name="bag" size={16} />
        Mi orden
        {count > 0 && (
          <span key={count} className="min-w-5 animate-[pop_250ms_ease-out] rounded-full bg-ink px-1.5 text-xs leading-5 text-white tabular-nums">
            {count}
            <span className="sr-only"> {count === 1 ? 'producto' : 'productos'}</span>
          </span>
        )}
      </a>
    </nav>
  );
}
