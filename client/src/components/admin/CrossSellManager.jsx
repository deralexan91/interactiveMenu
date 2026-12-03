import { useMemo, useState } from 'react';
import { SUGGESTION_TYPES, MAX_SUGGESTIONS } from '@menuia/shared';
import * as admin from '../../services/adminService.js';
import { useToast } from '../shared/Toast.jsx';
import Modal from '../shared/Modal.jsx';
import Icon from '../shared/Icon.jsx';
import { FormError } from '../shared/AuthShell.jsx';

const TYPE_LABELS = { complement: 'Complemento', drink: 'Bebida', dessert: 'Postre', upsell: 'Combo / upsell' };

export default function CrossSellManager({ rules, items, onChanged }) {
  const toast = useToast();
  const [editing, setEditing] = useState(null);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const r of rules) {
      if (!map.has(r.source_item_id)) map.set(r.source_item_id, { name: r.source_name, rules: [] });
      map.get(r.source_item_id).rules.push(r);
    }
    return [...map.entries()];
  }, [rules]);

  async function toggle(rule) {
    try {
      await admin.updateCrossSell(rule.id, { is_active: !rule.is_active });
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function remove(rule) {
    if (!window.confirm(`¿Eliminar la sugerencia «${rule.suggested_name}» para «${rule.source_name}»?`)) return;
    try {
      await admin.deleteCrossSell(rule.id);
      toast('Sugerencia eliminada');
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <section className="card" aria-labelledby="xs-title">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <h2 id="xs-title" className="font-semibold">Sugerencias (venta cruzada)</h2>
          <p className="text-sm text-ink-mute">
            Al abrir un plato se muestran hasta {MAX_SUGGESTIONS}, por prioridad. Solo aparecen si el plato sugerido está disponible a esa hora.
          </p>
        </div>
        <button type="button" className="btn-primary btn-sm shrink-0" onClick={() => setEditing({})} disabled={items.length < 2}>
          <Icon name="plus" size={14} />
          Nueva
        </button>
      </header>

      {grouped.length === 0 ? (
        <p className="px-4 py-10 text-center text-ink-soft">
          {items.length < 2 ? 'Necesitas al menos dos platos para crear sugerencias.' : 'Aún no hay sugerencias. Ej.: «Lechona» → «Limonada de coco».'}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {grouped.map(([sourceId, group]) => (
            <li key={sourceId} className="px-4 py-3">
              <p className="text-sm font-semibold">{group.name}</p>
              <ul className="mt-2 space-y-1.5">
                {group.rules.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 text-sm">
                    <span className="w-5 shrink-0 text-center text-xs font-semibold text-ink-mute" title="Prioridad">{r.priority}</span>
                    <Icon name="arrowRight" size={14} className="shrink-0 text-ink-mute" />
                    <span className={`min-w-0 flex-1 truncate ${r.is_active ? '' : 'text-ink-mute line-through'}`}>
                      <span className="text-ink-mute">{r.display_text}</span> {r.suggested_name}
                    </span>
                    <span className="hidden rounded-sm bg-fill px-1.5 py-0.5 text-xs text-ink-soft sm:inline">{TYPE_LABELS[r.suggestion_type]}</span>
                    <label className="flex items-center gap-1 text-xs text-ink-soft">
                      <input type="checkbox" checked={r.is_active} onChange={() => toggle(r)} className="size-4 accent-ink" />
                      <span className="sr-only sm:not-sr-only">Activa</span>
                    </label>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(r)} aria-label="Editar sugerencia">
                      <Icon name="edit" size={15} />
                    </button>
                    <button type="button" className="btn-danger btn-sm" onClick={() => remove(r)} aria-label="Eliminar sugerencia">
                      <Icon name="trash" size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <RuleForm
          key={editing.id || 'new'}
          rule={editing}
          items={items}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast('Sugerencia guardada');
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function RuleForm({ rule, items, onClose, onSaved }) {
  const isNew = !rule.id;
  const [form, setForm] = useState({
    source_item_id: rule.source_item_id || items[0]?.id || '',
    suggested_item_id: rule.suggested_item_id || items[1]?.id || '',
    suggestion_type: rule.suggestion_type || 'complement',
    display_text: rule.display_text || SUGGESTION_TYPES[rule.suggestion_type || 'complement'],
    priority: rule.priority ?? 1,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function setType(type) {
    // Keep custom copy; replace only the default copy of the previous type.
    setForm((f) => ({
      ...f,
      suggestion_type: type,
      display_text: Object.values(SUGGESTION_TYPES).includes(f.display_text) ? SUGGESTION_TYPES[type] : f.display_text,
    }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = { ...form, priority: Number(form.priority) };
      if (isNew) await admin.createCrossSell(body);
      else await admin.updateCrossSell(rule.id, body);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const options = items.map((i) => (
    <option key={i.id} value={i.id}>{i.name} — {i.category_name}</option>
  ));

  return (
    <Modal
      open
      title={isNew ? 'Nueva sugerencia' : 'Editar sugerencia'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" form="rule-form" className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </>
      }
    >
      <form id="rule-form" onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="r-src" className="field-label">Cuando el cliente abre</label>
          <select id="r-src" value={form.source_item_id} onChange={(e) => set('source_item_id', e.target.value)} className="field">{options}</select>
        </div>
        <div>
          <label htmlFor="r-sug" className="field-label">Sugerir</label>
          <select id="r-sug" value={form.suggested_item_id} onChange={(e) => set('suggested_item_id', e.target.value)} className="field">{options}</select>
        </div>
        <fieldset>
          <legend className="field-label">Tipo</legend>
          <div className="flex flex-wrap gap-2">
            {Object.keys(SUGGESTION_TYPES).map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={form.suggestion_type === t} onClick={() => setType(t)}>{TYPE_LABELS[t]}</button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <div>
            <label htmlFor="r-text" className="field-label">Texto que ve el cliente</label>
            <input id="r-text" maxLength={255} value={form.display_text} onChange={(e) => set('display_text', e.target.value)} className="field" />
          </div>
          <div>
            <label htmlFor="r-prio" className="field-label">Prioridad</label>
            <input id="r-prio" type="number" min="0" max="1000" value={form.priority} onChange={(e) => set('priority', e.target.value)} className="field" />
          </div>
        </div>
        <p className="text-xs text-ink-mute">Prioridad 1 aparece primero.</p>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
