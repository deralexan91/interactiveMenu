import { formatPrice } from '../../utils/formatters.js';
import ItemImage from './ItemImage.jsx';

export default function CrossSellCard({ suggestion, currency, onSelect }) {
  const { item } = suggestion;
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(suggestion)}
        className="card flex w-full items-center gap-3 p-2.5 text-left transition-colors hover:bg-fill"
      >
        <ItemImage item={item} className="size-14 shrink-0 rounded-md text-lg" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-ink-mute">{suggestion.display_text}</span>
          <span className="block truncate text-sm font-semibold">{item.name}</span>
        </span>
        <span className="shrink-0 text-sm font-semibold">+ {formatPrice(item.price, currency)}</span>
      </button>
    </li>
  );
}
