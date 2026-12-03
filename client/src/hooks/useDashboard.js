import { useEffect, useState } from 'react';

/**
 * Runs `fetcher(range)` whenever the range changes. Returns { data, loading, error }.
 * Stale responses from an older range are ignored.
 */
export function useDashboard(fetcher, range, extra) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const key = JSON.stringify([range, extra]);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetcher(range, extra)
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((error) => alive && setState({ data: null, loading: false, error }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state;
}
