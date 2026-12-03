import Icon from '../shared/Icon.jsx';
import { MAX_QTY } from '../../hooks/useOrder.js';

/** − qty + control. With `removable`, the minus becomes a trash button at 1. */
export default function QtyStepper({ value, onChange, min = 1, removable = false, label, size = 'md' }) {
  const atMin = value <= min;
  const showTrash = removable && value <= 1;
  const btn = size === 'sm' ? 'size-8' : 'size-10';

  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-full border border-line bg-surface">
      <button
        type="button"
        className={`${btn} flex items-center justify-center rounded-full text-ink hover:bg-fill disabled:opacity-40`}
        onClick={() => onChange(value - 1)}
        disabled={atMin && !showTrash}
        aria-label={showTrash ? 'Quitar de la orden' : 'Uno menos'}
      >
        <Icon name={showTrash ? 'trash' : 'minus'} size={16} />
      </button>
      <output aria-live="polite" className="min-w-7 text-center text-sm font-semibold tabular-nums">
        {value}
      </output>
      <button
        type="button"
        className={`${btn} flex items-center justify-center rounded-full text-ink hover:bg-fill disabled:opacity-40`}
        onClick={() => onChange(value + 1)}
        disabled={value >= MAX_QTY}
        aria-label="Uno más"
      >
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}
