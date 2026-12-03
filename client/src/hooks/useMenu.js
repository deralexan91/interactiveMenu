import { useCallback, useEffect, useState } from 'react';
import { fetchMenu } from '../services/menuService.js';

const REFRESH_MS = 5 * 60_000; // picks up price/availability/popular changes while the tab stays open

export function useMenu(slug) {
  const [state, setState] = useState({ menu: null, loading: true, error: null });

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const menu = await fetchMenu(slug);
        setState({ menu, loading: false, error: null });
      } catch (err) {
        if (!silent) setState({ menu: null, loading: false, error: err });
      }
    },
    [slug],
  );

  useEffect(() => {
    load();
    const id = setInterval(() => load(true), REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  return { ...state, reload: load };
}
