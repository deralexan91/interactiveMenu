import { useCallback, useEffect, useState } from 'react';
import * as admin from '../services/adminService.js';
import AdminLayout from '../components/admin/AdminLayout.jsx';
import CategoryManager from '../components/admin/CategoryManager.jsx';
import ItemList from '../components/admin/ItemList.jsx';
import ItemForm from '../components/admin/ItemForm.jsx';
import CrossSellManager from '../components/admin/CrossSellManager.jsx';
import LoadingSpinner from '../components/shared/LoadingSpinner.jsx';
import Modal from '../components/shared/Modal.jsx';
import Icon from '../components/shared/Icon.jsx';
import { useToast } from '../components/shared/Toast.jsx';

const TABS = [
  { key: 'items', label: 'Platos' },
  { key: 'categories', label: 'Categorías' },
  { key: 'cross', label: 'Sugerencias' },
];

export default function AdminPage() {
  return (
    <AdminLayout title="Menú">
      <MenuManagement />
    </AdminLayout>
  );
}

function MenuManagement() {
  const toast = useToast();
  const [tab, setTab] = useState(null);
  const [data, setData] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [categories, items, rules] = await Promise.all([admin.listCategories(), admin.listItems(), admin.listCrossSells()]);
      setData({ categories, items, rules });
      setTab((t) => t || (categories.length ? 'items' : 'categories'));
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return <LoadingSpinner />;

  const missingAi = data.items.filter((i) => !i.ai_description).length;

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Secciones del menú" className="flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === t.key ? 'border-ink text-ink' : 'border-transparent text-ink-mute hover:text-ink'}`}
          >
            {t.label}
            <span className="ml-1.5 text-xs font-medium text-ink-mute">
              {t.key === 'items' ? data.items.length : t.key === 'categories' ? data.categories.length : data.rules.length}
            </span>
          </button>
        ))}
      </div>

      {tab === 'items' && (
        <div role="tabpanel" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={() => setEditingItem({})} disabled={!data.categories.length}>
              <Icon name="plus" size={16} />
              Nuevo plato
            </button>
            {data.items.length > 0 && (
              <button type="button" className="btn-secondary text-ai" onClick={() => setBulkOpen(true)}>
                <Icon name="sparkles" size={16} />
                Mejorar descripciones con IA
              </button>
            )}
          </div>
          {!data.categories.length && <p className="text-sm text-ink-soft">Primero crea una categoría en la pestaña «Categorías».</p>}
          <ItemList
            items={data.items}
            setItems={(items) => setData((d) => ({ ...d, items }))}
            categories={data.categories}
            currency="COP"
            onEdit={setEditingItem}
            onChanged={load}
          />
        </div>
      )}

      {tab === 'categories' && (
        <div role="tabpanel">
          <CategoryManager categories={data.categories} setCategories={(categories) => setData((d) => ({ ...d, categories }))} onChanged={load} />
        </div>
      )}

      {tab === 'cross' && (
        <div role="tabpanel">
          <CrossSellManager rules={data.rules} items={data.items} onChanged={load} />
        </div>
      )}

      {editingItem && (
        <ItemForm
          key={editingItem.id || 'new'}
          item={editingItem}
          categories={data.categories}
          onClose={() => setEditingItem(null)}
          onSaved={(saved, isNew) => {
            toast(isNew ? 'Plato creado' : 'Plato guardado');
            // Keep the form open on a new item so the owner can generate its AI description.
            setEditingItem(isNew ? saved : null);
            load();
          }}
        />
      )}

      <BulkAIDialog open={bulkOpen} missing={missingAi} total={data.items.length} onClose={() => setBulkOpen(false)} onDone={load} />
    </div>
  );
}

function BulkAIDialog({ open, missing, total, onClose, onDone }) {
  const [overwrite, setOverwrite] = useState(false);
  const [state, setState] = useState({ busy: false, result: null, error: '' });
  const count = overwrite ? total : missing;

  async function run() {
    setState({ busy: true, result: null, error: '' });
    try {
      const result = await admin.aiDescriptionsBulk({ overwrite });
      setState({ busy: false, result, error: '' });
      onDone();
    } catch (err) {
      setState({ busy: false, result: null, error: err.message });
    }
  }

  function close() {
    if (state.busy) return;
    setState({ busy: false, result: null, error: '' });
    onClose();
  }

  return (
    <Modal
      open={open}
      title="Descripciones con IA"
      onClose={close}
      footer={
        state.result ? (
          <button type="button" className="btn-primary" onClick={close}>Listo</button>
        ) : (
          <>
            <button type="button" className="btn-secondary" onClick={close} disabled={state.busy}>Cancelar</button>
            <button type="button" className="btn-primary" onClick={run} disabled={state.busy || count === 0}>
              {state.busy ? 'Generando…' : `Generar ${count}`}
            </button>
          </>
        )
      }
    >
      {state.result ? (
        <div className="space-y-3 text-sm">
          <p>
            Se generaron <strong>{state.result.generated}</strong> de {state.result.total} descripciones
            {state.result.failed > 0 && <> ({state.result.failed} con error)</>}. El menú ya muestra la versión IA; puedes volver a la original desde cada plato.
          </p>
          {state.result.results.some((r) => r.error) && (
            <ul className="list-disc pl-5 text-danger">
              {state.result.results.filter((r) => r.error).map((r) => (
                <li key={r.item_id}>{r.name}: {r.error}</li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <p className="text-ink-soft">
            La IA reescribe la descripción de cada plato para hacerla más apetitosa (máx. 2 frases), sin inventar ingredientes. Tu texto original se conserva.
          </p>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} className="size-4 accent-ink" disabled={state.busy} />
            Regenerar también los {total - missing} platos que ya tienen versión IA
          </label>
          {state.busy && <p className="text-ink-mute">Esto puede tardar hasta un minuto…</p>}
          {state.error && <p role="alert" className="text-danger">{state.error}</p>}
        </div>
      )}
    </Modal>
  );
}
