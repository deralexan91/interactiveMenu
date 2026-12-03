import { useState } from 'react';
import * as admin from '../../services/adminService.js';
import Icon from '../shared/Icon.jsx';

/**
 * Generates an AI description preview for a saved item. The owner reviews it and
 * clicks "Usar" (onAccept) — nothing is saved until the item form is saved.
 */
export default function AIDescriptionButton({ itemId, onAccept, disabled }) {
  const [state, setState] = useState({ busy: false, preview: '', error: '' });

  async function generate() {
    setState({ busy: true, preview: '', error: '' });
    try {
      setState({ busy: false, preview: await admin.aiDescription(itemId), error: '' });
    } catch (err) {
      setState({ busy: false, preview: '', error: err.message });
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" className="btn-secondary btn-sm text-ai" onClick={generate} disabled={disabled || state.busy}>
        <Icon name="sparkles" size={14} />
        {state.busy ? 'Generando…' : state.preview ? 'Generar otra' : 'Mejorar con IA'}
      </button>
      {disabled && <p className="text-xs text-ink-mute">Guarda el plato primero para generar su descripción.</p>}
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state.preview && (
        <div className="rounded-md border border-ai/30 bg-ai-bg p-3">
          <p className="text-xs font-semibold text-ai">Propuesta de la IA</p>
          <p className="mt-1 text-sm">{state.preview}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => {
                onAccept(state.preview);
                setState({ busy: false, preview: '', error: '' });
              }}
            >
              Usar esta descripción
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setState({ busy: false, preview: '', error: '' })}>
              Descartar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
