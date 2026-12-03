import MenuItem from './MenuItem.jsx';

export default function CategorySection({ category, currency, onOpen, track, sectionRef }) {
  return (
    <section id={`cat-${category.slug}`} ref={sectionRef} data-category-id={category.id} aria-labelledby={`h-${category.slug}`}>
      <h2 id={`h-${category.slug}`} className="mb-3 text-lg leading-tight font-bold">
        {category.name}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {category.items.map((item) => (
          <MenuItem key={item.id} item={item} currency={currency} onOpen={onOpen} track={track} />
        ))}
      </ul>
    </section>
  );
}
