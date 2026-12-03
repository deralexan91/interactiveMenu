import { useEffect, useRef } from 'react';

/** Horizontally scrollable category tabs; the active tab follows scroll position. */
export default function CategoryList({ categories, activeId, onSelect }) {
  const listRef = useRef(null);

  // Keep the active tab visible inside the horizontal strip. Scroll only the strip:
  // scrollIntoView would also touch the page and cancel a smooth scroll in progress.
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector(`[data-id="${activeId}"]`);
    if (!el) return;
    list.scrollTo({ left: el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }, [activeId]);

  return (
    <nav aria-label="Categorías del menú">
      <ul ref={listRef} className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4">
        {categories.map((c) => {
          const active = c.id === activeId;
          return (
            <li key={c.id} data-id={c.id}>
              <a
                href={`#cat-${c.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelect(c);
                }}
                aria-current={active ? 'true' : undefined}
                className={`block border-b-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                  active ? 'border-ink text-ink' : 'border-transparent text-ink-mute hover:text-ink'
                }`}
              >
                {c.name}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
