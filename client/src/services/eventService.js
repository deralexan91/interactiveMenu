// Batches interaction events: flush every 30 s, at 50 queued events, and on page exit
// via navigator.sendBeacon (text/plain → no CORS preflight; the API parses it as JSON).
import { API_URL } from './api.js';

const FLUSH_MS = 30_000;
const MAX_QUEUE = 50;
const SESSION_KEY = 'menuia_session';

export function getSessionId() {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return (getSessionId.fallback ||= crypto.randomUUID());
  }
}

export function getDeviceType() {
  const w = window.innerWidth;
  const touch = navigator.maxTouchPoints > 0;
  if (w < 768) return 'mobile';
  if (w < 1100 && touch) return 'tablet';
  return 'desktop';
}

export function createTracker(slug) {
  const url = `${API_URL}/${encodeURIComponent(slug)}/events`;
  const session_id = getSessionId();
  const device_type = getDeviceType();
  let queue = [];
  let timer = null;

  function payload(events) {
    return JSON.stringify({ session_id, device_type, events });
  }

  function flush({ beacon = false } = {}) {
    if (!queue.length) return;
    const events = queue.splice(0, 100);
    const body = payload(events);
    if (beacon && navigator.sendBeacon) {
      const ok = navigator.sendBeacon(url, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
      if (ok) return;
    }
    fetch(url, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } })
      .catch(() => {
        // Network blip: put events back (bounded) for the next flush.
        queue = [...events, ...queue].slice(-200);
      });
  }

  function track(event_type, data = {}) {
    queue.push({ event_type, timestamp: new Date().toISOString(), ...data });
    if (queue.length >= MAX_QUEUE) flush();
  }

  const onHide = () => {
    if (document.visibilityState === 'hidden') flush({ beacon: true });
  };
  const onPageHide = () => flush({ beacon: true });

  function start() {
    timer = setInterval(flush, FLUSH_MS);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
  }

  function stop() {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', onPageHide);
    flush({ beacon: true });
  }

  return { track, flush, start, stop };
}
