import { useState } from 'react';
import { formatPrice } from '../../utils/formatters.js';
import { MAX_NOTE } from '../../hooks/useOrder.js';
import Icon from '../shared/Icon.jsx';
import QtyStepper from './QtyStepper.jsx';

/** "Mi orden": the customer's list to show the waiter. Nothing is sent to the restaurant. */
export default function OrderView({ lines, currency, onQty, onNote, onClear, onBrowse }) {
  if (!lines.length) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-center">
        <h2 className="text-lg font-semibold">Tu orden está vacía</h2>
        <p className="max-w-xs text-ink-soft">Abre un plato y toca «Agregar a mi orden» para armar tu pedido.</p>
        <div className="pt-2">
          <button type="button" className="btn-primary" onClick={onBrowse}>
            Ver el menú
          </button>
        </div>
      </div>
    );
  }

  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((sum, l) => sum + l.qty * Number(l.item.price), 0);

  function confirmClear() {
    if (window.confirm('¿Vaciar tu orden?')) onClear();
  }

  return (
    <section aria-labelledby="order-title" className="space-y-4">
      <header>
        <h2 id="order-title" className="text-xl font-bold">
          Mi orden
        </h2>
        <p className="mt-1 text-sm text-ink-soft">Muéstrale esta lista a tu mesero para hacer el pedido.</p>
      </header>

      <ul className="card divide-y divide-line">
        {lines.map((line) => (
          <OrderLine key={line.id} line={line} currency={currency} onQty={onQty} onNote={onNote} />
        ))}
      </ul>

      <div className="card space-y-1 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-lg font-bold">Total</span>
          <span className="text-2xl font-bold tabular-nums">{formatPrice(total, currency)}</span>
        </div>
        <p className="text-sm text-ink-mute">
          {count} {count === 1 ? 'producto' : 'productos'} · No incluye propina.
        </p>
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <button type="button" className="btn-secondary" onClick={onBrowse}>
          <Icon name="plus" size={16} />
          Agregar más platos
        </button>
        <button type="button" className="btn-danger" onClick={confirmClear}>
          <Icon name="trash" size={16} />
          Vaciar orden
        </button>
      </div>
    </section>
  );
}

function OrderLine({ line, currency, onQty, onNote }) {
  const { item, qty, note, available } = line;
  const [editingNote, setEditingNote] = useState(false);
  const noteId = `note-${item.id}`;

  return (
    <li className="space-y-2 p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base leading-snug font-semibold">{item.name}</h3>
          <p className="text-sm text-ink-mute tabular-nums">
            {formatPrice(item.price, currency)} c/u
          </p>
          {!available && (
            <p className="mt-1 flex items-center gap-1 text-sm font-medium text-danger">
              <Icon name="clock" size={14} />
              No disponible a esta hora
            </p>
          )}
        </div>
        <span className="pt-0.5 font-semibold tabular-nums">{formatPrice(qty * Number(item.price), currency)}</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <QtyStepper value={qty} onChange={(n) => onQty(item.id, n)} removable size="sm" label={`Cantidad de ${item.name}`} />
        {!note && !editingNote && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => setEditingNote(true)}>
            <Icon name="edit" size={14} />
            Añadir nota
          </button>
        )}
      </div>

      {(note || editingNote) && (
        <div>
          <label htmlFor={noteId} className="sr-only">
            Nota para {item.name}
          </label>
          <input
            id={noteId}
            className="field"
            value={note}
            maxLength={MAX_NOTE}
            placeholder="Ej.: sin cebolla, término medio"
            autoFocus={editingNote && !note}
            onChange={(e) => onNote(item.id, e.target.value)}
            onBlur={() => setEditingNote(false)}
          />
        </div>
      )}
    </li>
  );
}
