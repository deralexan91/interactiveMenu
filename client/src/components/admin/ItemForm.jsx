import { useState } from 'react';
import * as admin from '../../services/adminService.js';
import { ALLERGENS, DIETARY_TAGS } from '../../utils/allergenHelpers.js';
import Modal from '../shared/Modal.jsx';
import Icon from '../shared/Icon.jsx';
import { FormError } from '../shared/AuthShell.jsx';
import AIDescriptionButton from './AIDescriptionButton.jsx';

const EMPTY = {
  name: '', category_id: '', price: '', description: '', ai_description: '', use_ai_description: false,
  image_url: '', allergens: [], dietary_tags: [], is_active: true, is_recommended: false,
};

/** Create/edit a menu item. Mount with key={item.id || 'new'}. */
export default function ItemForm({ item, categories, onClose, onSaved }) {
  const isNew = !item.id;
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...item,
    category_id: item.category_id || categories[0]?.id || '',
    price: item.price ?? '',
    description: item.description || '',
    ai_description: item.ai_description || '',
    image_url: item.image_url || '',
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleIn = (key, value) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));

  async function onImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      set('image_url', await admin.uploadImage(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    const body = {
      name: form.name,
      category_id: form.category_id,
      price: Number(form.price),
      description: form.description,
      ai_description: form.ai_description || null,
      use_ai_description: Boolean(form.ai_description) && form.use_ai_description,
      image_url: form.image_url || null,
      allergens: form.allergens,
      dietary_tags: form.dietary_tags,
      is_active: form.is_active,
      is_recommended: form.is_recommended,
    };
    setBusy(true);
    setError('');
    try {
      const saved = isNew ? await admin.createItem(body) : await admin.updateItem(item.id, body);
      onSaved(saved, isNew);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={isNew ? 'Nuevo plato' : `Editar · ${item.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" form="item-form" className="btn-primary" disabled={busy || uploading}>
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="item-form" onSubmit={onSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <div>
            <label htmlFor="it-name" className="field-label">Nombre</label>
            <input id="it-name" required maxLength={255} value={form.name} onChange={(e) => set('name', e.target.value)} className="field" />
          </div>
          <div>
            <label htmlFor="it-price" className="field-label">Precio (COP)</label>
            <input id="it-price" required type="number" min="0" step="50" inputMode="numeric" value={form.price} onChange={(e) => set('price', e.target.value)} className="field" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="it-cat" className="field-label">Categoría</label>
            <select id="it-cat" required value={form.category_id} onChange={(e) => set('category_id', e.target.value)} className="field">
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <span className="field-label">Foto</span>
            <div className="flex items-center gap-3">
              {form.image_url ? (
                <img src={form.image_url} alt="" className="size-12 rounded-md object-cover" />
              ) : (
                <span className="flex size-12 items-center justify-center rounded-md bg-fill text-ink-mute"><Icon name="image" size={20} /></span>
              )}
              <label className="btn-secondary btn-sm cursor-pointer">
                {uploading ? 'Subiendo…' : form.image_url ? 'Cambiar' : 'Subir foto'}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onImage} className="sr-only" />
              </label>
              {form.image_url && (
                <button type="button" className="btn-ghost btn-sm" onClick={() => set('image_url', '')}>Quitar</button>
              )}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="it-desc" className="field-label">Descripción original</label>
          <textarea id="it-desc" rows={3} maxLength={1000} value={form.description} onChange={(e) => set('description', e.target.value)} className="field" placeholder="Ingredientes principales y acompañamientos" />
        </div>

        <div className="space-y-3 rounded-lg border border-line p-3">
          <AIDescriptionButton
            itemId={item.id}
            disabled={isNew}
            onAccept={(text) => setForm((f) => ({ ...f, ai_description: text, use_ai_description: true }))}
          />
          {form.ai_description && (
            <>
              <div>
                <label htmlFor="it-ai" className="field-label">Descripción con IA</label>
                <textarea id="it-ai" rows={3} maxLength={1000} value={form.ai_description} onChange={(e) => set('ai_description', e.target.value)} className="field" />
              </div>
              <fieldset>
                <legend className="field-label">El menú muestra</legend>
                <div className="flex gap-2">
                  <button type="button" className="chip" aria-pressed={!form.use_ai_description} onClick={() => set('use_ai_description', false)}>Original</button>
                  <button type="button" className="chip" aria-pressed={form.use_ai_description} onClick={() => set('use_ai_description', true)}>Versión IA</button>
                </div>
              </fieldset>
            </>
          )}
        </div>

        <fieldset>
          <legend className="field-label">Contiene (alérgenos)</legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((a) => (
              <button key={a.key} type="button" className="chip" aria-pressed={form.allergens.includes(a.key)} onClick={() => toggleIn('allergens', a.key)}>
                {a.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="field-label">Apto para</legend>
          <div className="flex flex-wrap gap-2">
            {DIETARY_TAGS.map((d) => (
              <button key={d.key} type="button" className="chip" aria-pressed={form.dietary_tags.includes(d.key)} onClick={() => toggleIn('dietary_tags', d.key)}>
                {d.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} className="size-4 accent-ink" />
          Visible en el menú
        </label>

        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={form.is_recommended} onChange={(e) => set('is_recommended', e.target.checked)} className="mt-0.5 size-4 accent-ink" />
          <span>
            Recomendado
            <span className="block text-ink-mute">Aparece en «Recomendados», arriba del menú, además de en su categoría.</span>
          </span>
        </label>

        <FormError message={error} />
      </form>
    </Modal>
  );
}
