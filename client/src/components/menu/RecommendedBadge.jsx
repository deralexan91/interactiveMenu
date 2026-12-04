import Icon from '../shared/Icon.jsx';

/** "Recomendado" marker for dishes the restaurant chose to push. */
export default function RecommendedBadge({ size = 'sm' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-rec-bg font-semibold text-rec ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon name="star" size={size === 'sm' ? 12 : 14} strokeWidth={2.2} />
      Recomendado
    </span>
  );
}
