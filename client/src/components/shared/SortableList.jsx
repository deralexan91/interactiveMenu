import { useState } from 'react';
import Icon from './Icon.jsx';

/**
 * Reorderable list: drag the handle (mouse) or use the ↑/↓ buttons (keyboard, touch).
 * onReorder(newItems) receives the full reordered array.
 */
export default function SortableList({ items, getId, renderItem, onReorder, label }) {
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);

  function move(from, to) {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onReorder(next);
  }

  return (
    <ul className="divide-y divide-line" aria-label={label}>
      {items.map((item, index) => {
        const id = getId(item);
        return (
          <li
            key={id}
            draggable={dragId === id}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              setOverId(id);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const from = items.findIndex((x) => getId(x) === dragId);
              move(from, index);
              setDragId(null);
              setOverId(null);
            }}
            onDragEnd={() => {
              setDragId(null);
              setOverId(null);
            }}
            className={`flex items-center gap-2 bg-surface py-2 pr-2 pl-1 ${overId === id && dragId !== id ? 'shadow-[inset_0_2px_0_var(--color-ink)]' : ''} ${
              dragId === id ? 'opacity-50' : ''
            }`}
          >
            <span
              className="hidden cursor-grab touch-none p-1 text-ink-mute active:cursor-grabbing sm:block"
              onMouseDown={() => setDragId(id)}
              onMouseUp={() => setDragId(null)}
              title="Arrastra para ordenar"
            >
              <Icon name="grip" size={18} strokeWidth={3} />
            </span>
            <span className="flex flex-col">
              <button type="button" className="rounded p-0.5 text-ink-mute hover:bg-fill hover:text-ink disabled:opacity-30" onClick={() => move(index, index - 1)} disabled={index === 0} aria-label="Subir">
                <Icon name="up" size={14} />
              </button>
              <button type="button" className="rounded p-0.5 text-ink-mute hover:bg-fill hover:text-ink disabled:opacity-30" onClick={() => move(index, index + 1)} disabled={index === items.length - 1} aria-label="Bajar">
                <Icon name="down" size={14} />
              </button>
            </span>
            <div className="min-w-0 flex-1">{renderItem(item, index)}</div>
          </li>
        );
      })}
    </ul>
  );
}
