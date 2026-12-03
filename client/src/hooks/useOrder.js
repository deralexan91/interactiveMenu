import { useCallback, useEffect, useState } from 'react';

// The order lives only on the customer's phone: it is a list to show the waiter, nothing is sent.
export const MAX_QTY = 99;
export const MAX_NOTE = 140;
const TTL_MS = 12 * 60 * 60 * 1000; // a forgotten order should not greet tomorrow's visit
const keyFor = (slug) => `menuia_order:${slug}`;

function load(slug) {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(slug)));
    if (saved && Array.isArray(saved.lines) && Date.now() - saved.updatedAt < TTL_MS) return saved.lines;
  } catch {
    // private mode or corrupted value: start empty
  }
  return [];
}

/** Order lines `{ id, qty, note }` for one restaurant, persisted in localStorage. */
export function useOrder(slug) {
  const [lines, setLines] = useState(() => load(slug));

  useEffect(() => {
    try {
      if (lines.length) localStorage.setItem(keyFor(slug), JSON.stringify({ lines, updatedAt: Date.now() }));
      else localStorage.removeItem(keyFor(slug));
    } catch {
      // storage unavailable: the order still works for this visit
    }
  }, [slug, lines]);

  const add = useCallback(
    (itemId, qty = 1) =>
      setLines((prev) =>
        prev.some((l) => l.id === itemId)
          ? prev.map((l) => (l.id === itemId ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l))
          : [...prev, { id: itemId, qty: Math.min(MAX_QTY, qty), note: '' }],
      ),
    [],
  );

  const setQty = useCallback(
    (itemId, qty) =>
      setLines((prev) =>
        qty <= 0 ? prev.filter((l) => l.id !== itemId) : prev.map((l) => (l.id === itemId ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)),
      ),
    [],
  );

  const setNote = useCallback(
    (itemId, note) => setLines((prev) => prev.map((l) => (l.id === itemId ? { ...l, note: note.slice(0, MAX_NOTE) } : l))),
    [],
  );

  const clear = useCallback(() => setLines([]), []);

  // Drop dishes the restaurant has since deleted.
  const prune = useCallback(
    (validIds) =>
      setLines((prev) => {
        const next = prev.filter((l) => validIds.has(l.id));
        return next.length === prev.length ? prev : next;
      }),
    [],
  );

  const count = lines.reduce((n, l) => n + l.qty, 0);
  return { lines, count, add, setQty, setNote, clear, prune };
}
