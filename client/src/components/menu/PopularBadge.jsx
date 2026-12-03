import Icon from '../shared/Icon.jsx';

/** "¡Popular!" social-proof badge. data-badge lets the card know the badge was the tap target. */
export default function PopularBadge({ size = 'sm' }) {
  return (
    <span
      data-badge="popular"
      className={`inline-flex items-center gap-1 rounded-full bg-hot-bg font-semibold text-hot ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon name="flame" size={size === 'sm' ? 12 : 14} strokeWidth={2.2} />
      ¡Popular!
    </span>
  );
}
