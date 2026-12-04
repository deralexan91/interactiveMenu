import Icon from '../shared/Icon.jsx';
import MenuItem from './MenuItem.jsx';

/** One menu section. The "Recomendados" section passes highlight (star in the heading, no repeated badges). */
export default function CategorySection({ category, currency, onOpen, track, sectionRef, highlight = false }) {
  return (
    <section id={`cat-${category.slug}`} ref={sectionRef} data-category-id={category.id} aria-labelledby={`h-${category.slug}`}>
      <h2 id={`h-${category.slug}`} className="mb-3 flex items-center gap-2 text-lg leading-tight font-bold">
        {highlight && <Icon name="star" size={18} strokeWidth={2.2} className="fill-current text-rec" />}
        {category.name}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {category.items.map((item) => (
          <MenuItem
            key={item.id}
            item={item}
            currency={currency}
            onOpen={onOpen}
            track={track}
            source={highlight ? 'recommended' : 'category_browse'}
            showRecommended={!highlight}
          />
        ))}
      </ul>
    </section>
  );
}
