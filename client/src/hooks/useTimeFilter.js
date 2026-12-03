import { useEffect, useState } from 'react';
import { nowMinutesInZone } from '../utils/timeHelpers.js';

/**
 * Current minutes since midnight in the restaurant's timezone, refreshed every minute,
 * so categories appear/disappear on their own (e.g. Desayunos at 11:00).
 * ?hora=HH:MM in the URL overrides it — handy for owners previewing other times.
 */
export function useTimeFilter(timeZone) {
  const override = (() => {
    const m = /^(\d{2}):(\d{2})$/.exec(new URLSearchParams(window.location.search).get('hora') || '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  })();
  const compute = () => (override ?? (timeZone ? nowMinutesInZone(timeZone) : null));
  const [minutes, setMinutes] = useState(compute);

  useEffect(() => {
    setMinutes(compute());
    if (override !== null) return undefined;
    const id = setInterval(() => setMinutes(compute()), 60_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeZone, override]);

  return { minutes, isPreview: override !== null };
}
