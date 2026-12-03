import { useCallback, useEffect, useRef } from 'react';
import { createTracker } from '../services/eventService.js';

/** Returns a stable track(event_type, data) for this restaurant's menu. */
export function useEventTracker(slug) {
  const trackerRef = useRef(null);

  useEffect(() => {
    if (!slug) return undefined;
    const tracker = createTracker(slug);
    tracker.start();
    trackerRef.current = tracker;
    return () => {
      tracker.stop();
      trackerRef.current = null;
    };
  }, [slug]);

  return useCallback((type, data) => trackerRef.current?.track(type, data), []);
}

/**
 * Fires `onSeen` once when the element stays ≥50% visible for 1 s (impression).
 * Returns a ref callback.
 */
export function useImpression(onSeen, enabled = true) {
  const done = useRef(false);
  const cb = useRef(onSeen);
  cb.current = onSeen;

  return useCallback(
    (node) => {
      if (!node || !enabled || done.current || typeof IntersectionObserver === 'undefined') return;
      let timer = null;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            timer = setTimeout(() => {
              done.current = true;
              cb.current();
              observer.disconnect();
            }, 1000);
          } else clearTimeout(timer);
        },
        { threshold: 0.5 },
      );
      observer.observe(node);
    },
    [enabled],
  );
}
