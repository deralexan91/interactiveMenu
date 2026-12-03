import { useState } from 'react';
import * as admin from '../../services/adminService.js';
import { describeWindow } from '../../utils/timeHelpers.js';
import { useToast } from '../shared/Toast.jsx';
import Modal from '../shared/Modal.jsx';
import SortableList from '../shared/SortableList.jsx';
import Icon from '../shared/Icon.jsx';
import { FormError } from '../shared/AuthShell.jsx';

export default function CategoryManager({ categories, setCategories, onChanged }) {
  const toast = useToast();
  const [editing, setEditing] = useState(null); // null | {} (new) | category

  async function reorder(next) {
    const previous = categories;
    setCategories(next);
    try {
      setCategories(await admin.reorderCategories(next.map((c) => c.id)));
    } catch (err) {
      setCategories(previous);
      toast(err.message, 'error');
    }
  }

  async function toggleActive(c) {
    try {
      await admin.updateCategory(c.id, { is_active: !c.is_active });
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function remove(c) {
    const msg = c.item_count
      ? `¿Eliminar «${c.name}» y sus ${c.item_count} platos? Esta acción no se puede deshacer.`
      : `¿Eliminar «${c.name}»?`;
    if (!window.confirm(msg)) return;
    try {
      await admin.deleteCategory(c.id);
      toast('Categoría eliminada');
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <section className="card" aria-labelledby="cat-title">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <h2 id="cat-title" className="font-semibold">Categorías</h2>
          <p className="text-sm text-ink-mute">El horario oculta la categoría fuera de su franja (hora del restaurante).</p>
        </div>
        <button type="button" className="btn-primary btn-sm" onClick={() => setEditing({})}>
          <Icon name="plus" size={14} />
          Nueva
        </button>
      </header>

      {categories.length === 0 ? (
        <p className="px-4 py-10 text-center text-ink-soft">Crea tu primera categoría, por ejemplo «Almuerzos» o «Bebidas».</p>
      ) : (
        <SortableList
          label="Orden de las categorías"
          items={categories}
          getId={(c) => c.id}
          onReorder={reorder}
          renderItem={(c) => (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className={`truncate font-medium ${c.is_active ? '' : 'text-ink-mute line-through'}`}>{c.name}</p>
                <p className="flex items-center gap-1 text-xs text-ink-mute">
                  <Icon name="clock" size={12} />
                  {describeWindow(c.time_available)} · {c.item_count} {c.item_count === 1 ? 'plato' : 'platos'}
                </p>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                <input type="checkbox" checked={c.is_active} onChange={() => toggleActive(c)} className="size-4 accent-ink" />
                Visible
              </label>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(c)} aria-label={`Editar ${c.name}`}>
                <Icon name="edit" size={16} />
              </button>
              <button type="button" className="btn-danger btn-sm" onClick={() => remove(c)} aria-label={`Eliminar ${c.name}`}>
                <Icon name="trash" size={16} />
              </button>
            </div>
          )}
        />
      )}

      {editing && (
        <CategoryForm
          key={editing.id || 'new'}
          category={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast('Categoría guardada');
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function CategoryForm({ category, onClose, onSaved }) {
  const isNew = !category.id;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [scheduled, setScheduled] = useState(Boolean(category.time_available));

  async function onSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      name: f.get('name'),
      time_available: scheduled ? { start: f.get('start'), end: f.get('end') } : null,
    };
    setBusy(true);
    setError('');
    try {
      if (isNew) await admin.createCategory(body);
      else await admin.updateCategory(category.id, body);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={isNew ? 'Nueva categoría' : 'Editar categoría'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" form="category-form" className="btn-primary" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
        <form id="category-form" onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="cat-name" className="field-label">Nombre</label>
            <input id="cat-name" name="name" required maxLength={255} defaultValue={category.name || ''} className="field" />
          </div>
          <fieldset>
            <legend className="field-label">Disponibilidad</legend>
            <div className="flex gap-2">
              <button type="button" className="chip" aria-pressed={!scheduled} onClick={() => setScheduled(false)}>Todo el día</button>
              <button type="button" className="chip" aria-pressed={scheduled} onClick={() => setScheduled(true)}>Con horario</button>
            </div>
            {scheduled && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cat-start" className="field-label">Desde</label>
                  <input id="cat-start" name="start" type="time" required defaultValue={category.time_available?.start || '06:00'} className="field" />
                </div>
                <div>
                  <label htmlFor="cat-end" className="field-label">Hasta</label>
                  <input id="cat-end" name="end" type="time" required defaultValue={category.time_available?.end || '11:00'} className="field" />
                </div>
                <p className="col-span-2 text-xs text-ink-mute">Si «Hasta» es menor que «Desde», el horario pasa la medianoche (ej. 20:00–02:00).</p>
              </div>
            )}
          </fieldset>
          <FormError message={error} />
        </form>
    </Modal>
  );
}
