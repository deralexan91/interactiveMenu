import api from './api.js';

const get = (path, params) => api.get(`/admin/dashboard/${path}`, { params }).then((r) => r.data);

export const fetchSummary = () => get('summary');
export const fetchTopItems = (range) => get('top-items', range);
export const fetchBottomItems = (range) => get('bottom-items', range);
export const fetchCategories = (range) => get('categories', range);
export const fetchPeakHours = (range) => get('peak-hours', range);
export const fetchTrends = (range, granularity) => get('trends', { ...range, granularity });
export const fetchSuggestions = (range) => get('suggestions', range);
