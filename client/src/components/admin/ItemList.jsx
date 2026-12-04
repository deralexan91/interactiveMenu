import { useMemo, useState } from 'react';
import * as admin from '../../services/adminService.js';
import { formatPrice } from '../../utils/formatters.js';
import { useToast } from '../shared/Toast.jsx';
import SortableList from '../shared/SortableList.jsx';
import Icon from '../shared/Icon.jsx';
import ItemImage from '../menu/ItemImage.jsx';

export default function ItemList({ items, setItems, categories, currency, onEdit, onChanged }) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories
      .filter((c) => !categoryId || c.id === categoryId)
      .map((c) => ({
        category: c,
        items: items.filter((i) => i.category_id === c.id && (!q || i.name.toLowerCase().includes(q))),
      }))
      .filter((g) => g.items.length || (!q && categoryId));
  }, [items, categories, search, categoryId]);

  async function reorder(categoryItems, next) {
    const previous = items;
    const others = items.filter((i) => i.category_id !== categoryItems[0].category_id);
    setItems([...others, ...next.map((it, idx) => ({ ...it, display_order: idx + 1 }))]);
    try {
      await admin.reorderItems(next.map((i) => i.id));
    } catch (err) {
      setItems(previous);
      toast(err.message, 'error');
    }
  }

  async function toggle(item, field) {
    try {
      const updated = await admin.updateItem(item.id, { [field]: !item[field] });
      setItems(items.map((i) => (i.id === item.id ? updated : i)));
    } catch (err) {
      toast(err.message, 'error');
    }
  }
  const toggleActive = (item) => toggle(item, 'is_active');
  const toggleRecommended = (item) => toggle(item, 'is_recommended');
  const recommendedCount = items.filter((i) => i.is_recommended).length;

  async function remove(item) {
    if (!window.confirm(`¿Eliminar «${item.name}»? También se borran sus sugerencias.`)) return;
    try {
      await admin.deleteItem(item.id);
      toast('Plato eliminado');
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <section className="space-y-4" aria-label="Platos">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          placeholder="Buscar plato"
          aria-label="Buscar plato"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="field sm:max-w-xs"
        />
        <select aria-label="Filtrar por categoría" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="field sm:max-w-xs">
          <option value="">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {items.length > 0 && (
        <p className="flex items-center gap-1.5 text-sm text-ink-soft">
          <Icon name="star" size={16} className="shrink-0 text-rec" />
          {recommendedCount
            ? `${recommendedCount} ${recommendedCount === 1 ? 'plato recomendado aparece' : 'platos recomendados aparecen'} arriba del menú.`
            : 'Marca con la estrella los platos que quieres destacar arriba del menú.'}
        </p>
      )}

      {groups.length === 0 && (
        <p className="card px-4 py-10 text-center text-ink-soft">
          {items.length ? 'Ningún plato coincide con la búsqueda.' : 'Aún no tienes platos. Agrega el primero con «Nuevo plato».'}
        </p>
      )}

      {groups.map(({ category, items: groupItems }) => (
        <div key={category.id} className="card overflow-hidden">
          <h3 className="border-b border-line bg-fill/60 px-4 py-2 text-sm font-semibold">{category.name}</h3>
          {groupItems.length === 0 ? (
            <p className="px-4 py-6 text-sm text-ink-mute">Sin platos en esta categoría.</p>
          ) : search ? (
            <ul className="divide-y divide-line">
              {groupItems.map((item) => (
                <li key={item.id} className="px-3 py-2">
                  <Row item={item} currency={currency} onEdit={onEdit} onToggle={toggleActive} onRecommend={toggleRecommended} onRemove={remove} />
                </li>
              ))}
            </ul>
          ) : (
            <SortableList
              label={`Orden de ${category.name}`}
              items={groupItems}
              getId={(i) => i.id}
              onReorder={(next) => reorder(groupItems, next)}
              renderItem={(item) => <Row item={item} currency={currency} onEdit={onEdit} onToggle={toggleActive} onRecommend={toggleRecommended} onRemove={remove} />}
            />
          )}
        </div>
      ))}
    </section>
  );
}

function Row({ item, currency, onEdit, onToggle, onRecommend, onRemove }) {
  return (
    <div className="flex items-center gap-3">
      <ItemImage item={item} className="size-11 shrink-0 rounded-md text-base" />
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-medium ${item.is_active ? '' : 'text-ink-mute line-through'}`}>{item.name}</p>
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-mute">
          {formatPrice(item.price, currency)}
          {item.use_ai_description && <span className="rounded-sm bg-ai-bg px-1 font-semibold text-ai">IA</span>}
          {item.is_recommended && <span className="rounded-sm bg-rec-bg px-1 font-semibold text-rec">Recomendado</span>}
          {item.is_popular && <span className="rounded-sm bg-hot-bg px-1 font-semibold text-hot">Popular</span>}
        </p>
      </div>
      <label className="hidden items-center gap-1.5 text-xs text-ink-soft sm:flex">
        <input type="checkbox" checked={item.is_active} onChange={() => onToggle(item)} className="size-4 accent-ink" />
        Visible
      </label>
      <button
        type="button"
        className={`btn-ghost btn-sm ${item.is_recommended ? 'text-rec' : 'text-ink-mute'}`}
        onClick={() => onRecommend(item)}
        aria-pressed={item.is_recommended}
        aria-label={`Recomendar ${item.name}`}
        title={item.is_recommended ? 'Quitar de Recomendados' : 'Recomendar: aparece arriba del menú'}
      >
        <Icon name="star" size={16} className={item.is_recommended ? 'fill-current' : ''} />
      </button>
      <button type="button" className="btn-ghost btn-sm" onClick={() => onEdit(item)} aria-label={`Editar ${item.name}`}>
        <Icon name="edit" size={16} />
      </button>
      <button type="button" className="btn-danger btn-sm" onClick={() => onRemove(item)} aria-label={`Eliminar ${item.name}`}>
        <Icon name="trash" size={16} />
      </button>
    </div>
  );
}
