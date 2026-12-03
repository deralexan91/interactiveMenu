import { useEffect, useRef } from 'react';

/** Restaurant header + sticky navigation (tabs, filters, search) + content. */
export default function MenuLayout({ restaurant, stickyBar, children }) {
  const barRef = useRef(null);

  // Publish the sticky bar height (--sticky-h) so anchor scrolling and scroll-spy clear it.
  useEffect(() => {
    const root = document.documentElement;
    const observer = new ResizeObserver(([entry]) => root.style.setProperty('--sticky-h', `${Math.round(entry.target.offsetHeight)}px`));
    observer.observe(barRef.current);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--sticky-h');
    };
  }, []);

  return (
    <div className="min-h-dvh">
      <header>
        {restaurant.cover_image_url && (
          <img src={restaurant.cover_image_url} alt="" className="aspect-[16/7] w-full object-cover sm:aspect-[16/5]" />
        )}
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-5 pb-3">
          {restaurant.logo_url && (
            <img src={restaurant.logo_url} alt="" className="size-14 shrink-0 rounded-lg border border-line bg-surface object-cover" />
          )}
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight font-bold">{restaurant.name}</h1>
            {(restaurant.address || restaurant.city) && (
              <p className="truncate text-sm text-ink-mute">{[restaurant.address, restaurant.city].filter(Boolean).join(' · ')}</p>
            )}
          </div>
        </div>
        {restaurant.description && <p className="mx-auto max-w-3xl px-4 pb-2 text-sm leading-relaxed text-ink-soft">{restaurant.description}</p>}
      </header>

      <div ref={barRef} className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur">
        <div className="mx-auto max-w-3xl px-4 pt-2">{stickyBar}</div>
      </div>

      <main className="mx-auto max-w-3xl px-4 pt-5 pb-16">{children}</main>

      <footer className="pb-safe text-center text-xs text-ink-mute">
        Menú digital por <span className="font-semibold">MenuIA</span>
      </footer>
    </div>
  );
}
