// Dish photo, or a neutral tile with the dish's initial when the owner hasn't uploaded one.
export default function ItemImage({ item, className = '', eager = false }) {
  if (item.image_url) {
    return (
      <img
        src={item.image_url}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={`bg-fill object-cover ${className}`}
      />
    );
  }
  return (
    <div className={`flex items-center justify-center bg-fill text-2xl font-semibold text-ink-mute ${className}`} aria-hidden="true">
      {item.name.charAt(0)}
    </div>
  );
}
