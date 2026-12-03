import { useState } from 'react';
import * as admin from '../../services/adminService.js';
import { TIMEZONES } from '../../utils/timeHelpers.js';
import { useToast } from '../shared/Toast.jsx';
import Icon from '../shared/Icon.jsx';
import { FormError } from '../shared/AuthShell.jsx';

export default function RestaurantSettings({ restaurant, onSaved, canEdit }) {
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    name: restaurant.name || '',
    slug: restaurant.slug || '',
    cuisine_type: restaurant.cuisine_type || '',
    description: restaurant.description || '',
    address: restaurant.address || '',
    city: restaurant.city || '',
    phone: restaurant.phone || '',
    timezone: restaurant.timezone || 'America/Bogota',
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [uploading, setUploading] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = await admin.updateRestaurant(form);
      toast('Datos guardados');
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function upload(kind, e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(kind);
    try {
      onSaved(kind === 'logo' ? await admin.uploadLogo(file) : await admin.uploadCover(file));
      toast(kind === 'logo' ? 'Logo actualizado' : 'Portada actualizada');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setUploading('');
    }
  }

  async function improveDescription() {
    setAiBusy(true);
    try {
      set('description', await admin.aiRestaurantDescription(form.description));
      toast('Revisa la propuesta y guarda si te gusta');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setAiBusy(false);
    }
  }

  const field = (key, label, props = {}) => (
    <div>
      <label htmlFor={`rs-${key}`} className="field-label">{label}</label>
      <input id={`rs-${key}`} value={form[key]} onChange={(e) => set(key, e.target.value)} disabled={!canEdit} className="field disabled:bg-fill" {...props} />
    </div>
  );

  return (
    <section className="card" aria-labelledby="rs-title">
      <h2 id="rs-title" className="border-b border-line px-4 py-3 font-semibold">Datos del restaurante</h2>
      <form onSubmit={onSubmit} className="space-y-5 p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <ImagePicker label="Logo" url={restaurant.logo_url} busy={uploading === 'logo'} disabled={!canEdit} onChange={(e) => upload('logo', e)} square />
          <ImagePicker label="Portada" url={restaurant.cover_image_url} busy={uploading === 'cover'} disabled={!canEdit} onChange={(e) => upload('cover', e)} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {field('name', 'Nombre', { required: true, maxLength: 255 })}
          <div>
            <label htmlFor="rs-slug" className="field-label">URL del menú</label>
            <div className="flex items-center rounded-md border border-line bg-fill focus-within:border-ink">
              <span className="pl-3 text-sm text-ink-mute">/</span>
              <input
                id="rs-slug"
                value={form.slug}
                onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                disabled={!canEdit}
                required
                minLength={3}
                maxLength={100}
                aria-describedby="rs-slug-hint"
                className="w-full rounded-r-md bg-surface px-2 py-2.5 text-sm focus:outline-none disabled:bg-fill"
              />
            </div>
            <p id="rs-slug-hint" className="mt-1 text-xs text-ink-mute">Si la cambias, los QR ya impresos dejan de funcionar.</p>
          </div>
          {field('cuisine_type', 'Tipo de cocina', { maxLength: 100, placeholder: 'Ej.: Cocina típica tolimense' })}
          {field('phone', 'Teléfono', { maxLength: 20, type: 'tel' })}
          {field('address', 'Dirección', { maxLength: 300 })}
          {field('city', 'Ciudad', { maxLength: 100 })}
          <div>
            <label htmlFor="rs-tz" className="field-label">Zona horaria</label>
            <select id="rs-tz" value={form.timezone} onChange={(e) => set('timezone', e.target.value)} disabled={!canEdit} className="field disabled:bg-fill">
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-2">
            <label htmlFor="rs-desc" className="field-label">Descripción</label>
            {canEdit && (
              <button type="button" className="btn-ghost btn-sm mb-1 text-ai" onClick={improveDescription} disabled={aiBusy}>
                <Icon name="sparkles" size={14} />
                {aiBusy ? 'Generando…' : 'Mejorar con IA'}
              </button>
            )}
          </div>
          <textarea id="rs-desc" rows={3} maxLength={1000} value={form.description} onChange={(e) => set('description', e.target.value)} disabled={!canEdit} className="field disabled:bg-fill" />
        </div>

        <FormError message={error} />
        {canEdit ? (
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</button>
        ) : (
          <p className="text-sm text-ink-mute">Solo el propietario puede editar estos datos.</p>
        )}
      </form>
    </section>
  );
}

function ImagePicker({ label, url, busy, disabled, onChange, square }) {
  return (
    <div>
      <span className="field-label">{label}</span>
      <div className="flex items-center gap-3">
        {url ? (
          <img src={url} alt="" className={`rounded-md border border-line object-cover ${square ? 'size-16' : 'h-16 w-28'}`} />
        ) : (
          <span className={`flex items-center justify-center rounded-md bg-fill text-ink-mute ${square ? 'size-16' : 'h-16 w-28'}`}>
            <Icon name="image" size={22} />
          </span>
        )}
        {!disabled && (
          <label className="btn-secondary btn-sm cursor-pointer">
            {busy ? 'Subiendo…' : url ? 'Cambiar' : 'Subir'}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onChange} className="sr-only" />
          </label>
        )}
      </div>
    </div>
  );
}
