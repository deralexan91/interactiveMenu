import { EVENT_TYPES } from '@menuia/shared';
import { useImpression } from '../../hooks/useEventTracker.js';
import { formatPrice } from '../../utils/formatters.js';
import { DIETARY_SHORT, dietaryLabel } from '../../utils/allergenHelpers.js';
import PopularBadge from './PopularBadge.jsx';
import RecommendedBadge from './RecommendedBadge.jsx';
import ItemImage from './ItemImage.jsx';

export default function MenuItem({ item, currency, onOpen, track, source = 'category_browse', showRecommended = true }) {
  const impressionRef = useImpression(() =>
    track(EVENT_TYPES.ITEM_VIEW, { item_id: item.id, category_id: item.category_id }),
  );

  function handleClick(e) {
    const fromBadge = Boolean(e.target.closest('[data-badge]'));
    if (fromBadge) track(EVENT_TYPES.BADGE_CLICKED, { item_id: item.id, category_id: item.category_id });
    onOpen(item, fromBadge ? 'popular_badge' : source);
  }

  return (
    <li ref={impressionRef}>
      <button
        type="button"
        onClick={handleClick}
        className="card flex w-full gap-3 p-3 text-left transition-shadow hover:shadow-md active:scale-[0.99]"
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-[15px] leading-snug font-semibold">{item.name}</h3>
            {showRecommended && item.is_recommended && <RecommendedBadge />}
            {item.is_popular && <PopularBadge />}
          </div>
          {item.description && <p className="mt-1 line-clamp-2 text-sm leading-snug text-ink-soft">{item.description}</p>}
          <div className="mt-auto flex items-center gap-2 pt-2">
            <span className="font-semibold">{formatPrice(item.price, currency)}</span>
            {item.dietary_tags.length > 0 && (
              <span className="flex gap-1">
                {item.dietary_tags.map((tag) => (
                  <abbr
                    key={tag}
                    title={dietaryLabel(tag)}
                    className="rounded-sm border border-ok/30 bg-ok-bg px-1 text-[10px] font-bold text-ok no-underline"
                  >
                    {DIETARY_SHORT[tag] || tag}
                  </abbr>
                ))}
              </span>
            )}
          </div>
        </div>
        <ItemImage item={item} className="size-24 shrink-0 rounded-md" />
      </button>
    </li>
  );
}
