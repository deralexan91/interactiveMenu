import { useEffect, useRef, useState } from 'react';
import { EVENT_TYPES } from '@menuia/shared';
import { formatPrice } from '../../utils/formatters.js';
import { allergenLabel, dietaryLabel } from '../../utils/allergenHelpers.js';
import Icon from '../shared/Icon.jsx';
import PopularBadge from './PopularBadge.jsx';
import RecommendedBadge from './RecommendedBadge.jsx';
import ItemImage from './ItemImage.jsx';
import CrossSellCard from './CrossSellCard.jsx';
import QtyStepper from './QtyStepper.jsx';

/**
 * Item detail: bottom sheet on mobile, centered dialog from 640px. Native <dialog>
 * gives focus trapping, Escape-to-close and an inert background for free.
 */
export default function ItemDetail({ item, suggestions, currency, inOrder = 0, onAdd, onClose, onSelectSuggestion, track }) {
  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setQty(1);
  }, [item?.id]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (item && !dialog.open) {
      dialog.showModal();
      document.body.style.overflow = 'hidden';
    }
    if (!item && dialog.open) dialog.close();
    if (!item) document.body.style.overflow = '';
    scrollRef.current?.scrollTo({ top: 0 });
  }, [item]);

  // Impressions for each suggestion shown with this item.
  useEffect(() => {
    if (!item) return;
    for (const s of suggestions) {
      track(EVENT_TYPES.SUGGESTION_SHOWN, {
        item_id: s.item.id,
        metadata: { rule_id: s.rule_id, source_item: item.id, suggested_item: s.item.id, type: s.suggestion_type },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  useEffect(() => () => {
    document.body.style.overflow = '';
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && onClose()}
      aria-labelledby="item-detail-title"
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-xl bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/45 open:animate-[sheet-up_280ms_var(--ease-sheet)] sm:m-auto sm:max-w-lg sm:rounded-xl"
    >
      {item && (
        <div ref={scrollRef} className="max-h-[92dvh] overflow-y-auto">
          <div className="relative">
            {item.image_url ? (
              <ItemImage item={item} eager className="aspect-[16/10] w-full" />
            ) : (
              <div className="h-14" aria-hidden="true" />
            )}
            <span className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/80 sm:hidden" aria-hidden="true" />
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 rounded-full bg-surface/90 p-2 text-ink shadow-sm backdrop-blur hover:bg-surface"
              aria-label="Cerrar"
            >
              <Icon name="close" size={18} />
            </button>
          </div>

          <div className="space-y-5 px-5 pt-4 pb-5">
            <header className="space-y-2">
              {(item.is_recommended || item.is_popular) && (
                <div className="flex flex-wrap gap-2">
                  {item.is_recommended && <RecommendedBadge size="md" />}
                  {item.is_popular && <PopularBadge size="md" />}
                </div>
              )}
              <h2 id="item-detail-title" className="text-xl leading-tight font-bold">
                {item.name}
              </h2>
              <p className="text-lg font-semibold">{formatPrice(item.price, currency)}</p>
              {item.description && <p className="leading-relaxed text-ink-soft">{item.description}</p>}
            </header>

            {(item.allergens.length > 0 || item.dietary_tags.length > 0) && (
              <dl className="space-y-2 text-sm">
                {item.allergens.length > 0 && (
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <dt className="font-semibold">Contiene:</dt>
                    <dd className="text-ink-soft">{item.allergens.map(allergenLabel).join(', ')}</dd>
                  </div>
                )}
                {item.dietary_tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <dt className="sr-only">Apto para</dt>
                    {item.dietary_tags.map((t) => (
                      <dd key={t} className="rounded-full bg-ok-bg px-2.5 py-0.5 text-xs font-semibold text-ok">
                        {dietaryLabel(t)}
                      </dd>
                    ))}
                  </div>
                )}
              </dl>
            )}

            {suggestions.length > 0 && (
              <section aria-labelledby="suggestions-title" className="border-t border-line pt-4">
                <h3 id="suggestions-title" className="mb-3 text-sm font-semibold">
                  Recomendado para acompañar
                </h3>
                <ul className="space-y-2">
                  {suggestions.map((s) => (
                    <CrossSellCard key={s.rule_id} suggestion={s} currency={currency} onSelect={onSelectSuggestion} />
                  ))}
                </ul>
              </section>
            )}
          </div>

          <footer className="sticky bottom-0 border-t border-line bg-surface px-5 pt-3 pb-safe">
            {inOrder > 0 && (
              <p className="mb-2 flex items-center gap-1.5 text-sm text-ok">
                <Icon name="check" size={16} />
                Ya tienes {inOrder} en tu orden
              </p>
            )}
            <div className="flex items-center gap-3">
              <QtyStepper value={qty} onChange={setQty} label="Cantidad" />
              <button type="button" className="btn-primary flex-1 py-3" onClick={() => onAdd(item, qty)}>
                Agregar · {formatPrice(qty * Number(item.price), currency)}
              </button>
            </div>
          </footer>
        </div>
      )}
    </dialog>
  );
}
