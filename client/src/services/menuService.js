import api from './api.js';

export const fetchMenu = (slug) => api.get(`/${encodeURIComponent(slug)}/menu`).then((r) => r.data);
export const fetchItem = (slug, itemSlug) => api.get(`/${encodeURIComponent(slug)}/item/${encodeURIComponent(itemSlug)}`).then((r) => r.data);
export const fetchPopular = (slug) => api.get(`/${encodeURIComponent(slug)}/popular`).then((r) => r.data.items);
