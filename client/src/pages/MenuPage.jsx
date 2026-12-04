import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { EVENT_TYPES, filterMenu, suggestionsFor, visibleItemIds } from '@menuia/shared';
import { useMenu } from '../hooks/useMenu.js';
import { useEventTracker } from '../hooks/useEventTracker.js';
import { useTimeFilter } from '../hooks/useTimeFilter.js';
import { useOrder } from '../hooks/useOrder.js';
import { loadFilters, saveFilters } from '../utils/allergenHelpers.js';
import MenuLayout from '../components/menu/MenuLayout.jsx';
import CategoryList from '../components/menu/CategoryList.jsx';
import CategorySection from '../components/menu/CategorySection.jsx';
import AllergenFilter from '../components/menu/AllergenFilter.jsx';
import SearchBar from '../components/menu/SearchBar.jsx';
import ItemDetail from '../components/menu/ItemDetail.jsx';
import OrderView from '../components/menu/OrderView.jsx';
import ViewTabs from '../components/menu/ViewTabs.jsx';
import LoadingSpinner from '../components/shared/LoadingSpinner.jsx';

export default function MenuPage() {
  const { slug } = useParams();
  const { menu, loading, error, reload } = useMenu(slug);
  const track = useEventTracker(menu ? slug : null);
  const { minutes, isPreview } = useTimeFilter(menu?.restaurant.timezone);
  const [filters, setFilters] = useState(loadFilters);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const seenCategories = useRef(new Set());
  const sections = useRef(new Map());
  const order = useOrder(slug);
  const location = useLocation();
  const navigate = useNavigate();
  const view = location.hash === '#orden' ? 'order' : 'menu';
  const menuScroll = useRef(0);

  const currency = menu?.restaurant.currency || 'COP';

  // Time + allergen/dietary filters (used for suggestions), then search on top (for the list).
  const available = useMemo(
    () => (menu ? filterMenu(menu, { minutes, allergens: filters.allergens, dietary: filters.dietary }) : null),
    [menu, minutes, filters],
  );
  const filtered = useMemo(() => (available ? filterMenu(available, { search }) : null), [available, search]);

  // Dishes the restaurant recommends go first, as their own section (and tab). Hidden while searching.
  const shown = useMemo(() => {
    if (!filtered || search.trim()) return filtered;
    const items = filtered.categories.flatMap((c) => c.items).filter((i) => i.is_recommended);
    if (!items.length) return filtered;
    return { ...filtered, categories: [{ id: RECOMMENDED_ID, slug: RECOMMENDED_ID, name: 'Recomendados', items }, ...filtered.categories] };
  }, [filtered, search]);
  const openNow = useMemo(() => (menu ? filterMenu(menu, { minutes }) : null), [menu, minutes]);

  const itemsById = useMemo(
    () => new Map(menu ? menu.categories.flatMap((c) => c.items.map((i) => [i.id, i])) : []),
    [menu],
  );
  const { prune } = order;
  useEffect(() => {
    if (menu) prune(new Set(itemsById.keys()));
  }, [menu, itemsById, prune]);

  const orderLines = useMemo(() => {
    const openIds = openNow ? visibleItemIds(openNow) : new Set();
    return order.lines
      .filter((l) => itemsById.has(l.id))
      .map((l) => ({ ...l, item: itemsById.get(l.id), available: openIds.has(l.id) }));
  }, [order.lines, itemsById, openNow]);

  // The order view is a hash (#orden) so the phone's back button returns to the menu.
  function showView(next) {
    if (next === view) return;
    if (view === 'menu') menuScroll.current = window.scrollY;
    navigate({ search: location.search, hash: next === 'order' ? 'orden' : '' });
  }

  useLayoutEffect(() => {
    window.scrollTo({ top: view === 'order' ? 0 : menuScroll.current });
  }, [view]);

  function addToOrder(item, qty) {
    order.add(item.id, qty);
    setSelected(null);
  }

  const suggestions = useMemo(
    () => (selected && menu ? suggestionsFor(menu, selected.id, visibleItemIds(available)) : []),
    [selected, menu, available],
  );

  useEffect(() => {
    if (!menu) return;
    document.title = `${menu.restaurant.name} · Menú`;
    track(EVENT_TYPES.MENU_VIEW, { metadata: { referrer: document.referrer ? 'link' : 'qr' } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(menu)]);

  const trackCategory = useCallback(
    (categoryId, source) => {
      if (categoryId === RECOMMENDED_ID || seenCategories.current.has(categoryId)) return;
      seenCategories.current.add(categoryId);
      track(EVENT_TYPES.CATEGORY_VIEW, { category_id: categoryId, metadata: { source } });
    },
    [track],
  );

  // Scroll-spy: the section crossing the area under the sticky bar becomes active.
  useEffect(() => {
    if (!shown?.categories.length) return undefined;
    setActiveId((id) => (shown.categories.some((c) => c.id === id) ? id : shown.categories[0].id));
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!hit) return;
        const id = hit.target.dataset.categoryId;
        setActiveId(id);
        trackCategory(id, 'scroll');
      },
      { rootMargin: `-${stickyHeight() + 12}px 0px -55% 0px` },
    );
    sections.current.forEach((node) => node && observer.observe(node));
    return () => observer.disconnect();
  }, [shown, trackCategory]);

  function selectCategory(category) {
    setActiveId(category.id);
    trackCategory(category.id, 'tab');
    sections.current.get(category.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function toggleFilter(kind, key) {
    setFilters((prev) => {
      const field = kind === 'allergen' ? 'allergens' : 'dietary';
      const on = !prev[field].includes(key);
      const next = { ...prev, [field]: on ? [...prev[field], key] : prev[field].filter((k) => k !== key) };
      saveFilters(next);
      track(EVENT_TYPES.FILTER_APPLIED, { metadata: { filter_type: kind, value: key, active: on } });
      return next;
    });
  }

  function clearFilters() {
    const next = { allergens: [], dietary: [] };
    saveFilters(next);
    setFilters(next);
    track(EVENT_TYPES.FILTER_APPLIED, { metadata: { filter_type: 'clear' } });
  }

  const openItem = useCallback(
    (item, source) => {
      track(EVENT_TYPES.ITEM_TAP, { item_id: item.id, category_id: item.category_id, metadata: { source } });
      setSelected(item);
    },
    [track],
  );

  function selectSuggestion(s) {
    track(EVENT_TYPES.SUGGESTION_TAPPED, {
      item_id: s.item.id,
      metadata: { rule_id: s.rule_id, source_item: selected.id, suggested_item: s.item.id, type: s.suggestion_type },
    });
    openItem(s.item, 'suggestion');
  }

  if (loading) return <LoadingSpinner fullScreen label="Cargando el menú…" />;
  if (error) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-xl font-semibold">{error.status === 404 ? 'Este menú no existe' : 'No pudimos cargar el menú'}</h1>
        <p className="text-ink-soft">
          {error.status === 404 ? 'Revisa el código QR o pide ayuda a tu mesero.' : 'Revisa tu conexión a internet.'}
        </p>
        {error.status !== 404 && (
          <button type="button" className="btn-primary" onClick={() => reload()}>
            Reintentar
          </button>
        )}
      </main>
    );
  }

  const hasFilters = filters.allergens.length + filters.dietary.length > 0 || search;

  return (
    <MenuLayout
      restaurant={menu.restaurant}
      stickyBar={
        <>
          <ViewTabs view={view} count={order.count} search={location.search} onChange={showView} />
          {view === 'menu' && (
            <>
              {shown.categories.length > 0 && <CategoryList categories={shown.categories} activeId={activeId} onSelect={selectCategory} />}
              <div className="pt-2">
                <SearchBar value={search} onChange={setSearch} />
              </div>
              <AllergenFilter filters={filters} onToggle={toggleFilter} onClear={clearFilters} />
            </>
          )}
        </>
      }
    >
      {view === 'order' && (
        <OrderView
          lines={orderLines}
          currency={currency}
          onQty={order.setQty}
          onNote={order.setNote}
          onClear={order.clear}
          onBrowse={() => showView('menu')}
        />
      )}

      <div hidden={view !== 'menu'}>
        {isPreview && (
          <p className="mb-4 rounded-md bg-ai-bg px-3 py-2 text-sm text-ai">
            Vista previa del menú a las {new URLSearchParams(window.location.search).get('hora')}.
          </p>
        )}

        {openNow.categories.length === 0 ? (
          <EmptyState title="No hay platos disponibles a esta hora" text="Vuelve más tarde o pregunta a tu mesero." />
        ) : shown.categories.length === 0 ? (
          <EmptyState
            title="Ningún plato coincide"
            text="Prueba con otros filtros o borra la búsqueda."
            action={
              hasFilters && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setSearch('');
                    clearFilters();
                  }}
                >
                  Ver todo el menú
                </button>
              )
            }
          />
        ) : (
          <div className="space-y-8">
            {shown.categories.map((category) => (
              <CategorySection
                key={category.id}
                category={category}
                currency={currency}
                onOpen={openItem}
                track={track}
                highlight={category.id === RECOMMENDED_ID}
                sectionRef={(node) => sections.current.set(category.id, node)}
              />
            ))}
          </div>
        )}
      </div>

      <ItemDetail
        item={selected}
        suggestions={suggestions}
        currency={currency}
        inOrder={selected ? order.lines.find((l) => l.id === selected.id)?.qty || 0 : 0}
        onAdd={addToOrder}
        onClose={() => setSelected(null)}
        onSelectSuggestion={selectSuggestion}
        track={track}
      />
    </MenuLayout>
  );
}

const RECOMMENDED_ID = 'recomendados';

const stickyHeight = () => parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sticky-h'), 10) || 128;

function EmptyState({ title, text, action }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-ink-soft">{text}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
