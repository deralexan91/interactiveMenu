// Axios instance + interceptors. VITE_API_URL is the API base in production
// (e.g. https://api.menuia.co/api/v1); in dev Vite proxies /api to localhost:3001.
import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

function storage(key) {
  return {
    get: () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set: (t) => {
      try {
        localStorage.setItem(key, t);
      } catch {
        /* private mode */
      }
    },
    clear: () => {
      try {
        localStorage.removeItem(key);
      } catch {
        /* private mode */
      }
    },
  };
}

// Restaurant panel session, and the separate MenuIA platform-admin session.
export const tokenStore = storage('menuia_token');
export const platformTokenStore = storage('menuia_platform_token');

const api = axios.create({ baseURL: API_URL, timeout: 20_000 });

api.interceptors.request.use((config) => {
  const url = config.url || '';
  const token = url.startsWith('/admin') ? tokenStore.get() : url.startsWith('/platform') ? platformTokenStore.get() : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || '';
    if (status === 401 && url.startsWith('/admin') && !url.startsWith('/admin/login')) onUnauthorized();
    const message = err.response?.data?.error || (err.code === 'ECONNABORTED' ? 'La conexión tardó demasiado' : 'No se pudo conectar con el servidor');
    return Promise.reject(Object.assign(new Error(message), { status }));
  },
);

export default api;
