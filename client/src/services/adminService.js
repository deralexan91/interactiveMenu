import api from './api.js';

const data = (r) => r.data;

// Auth
export const login = (email, password) => api.post('/admin/login', { email, password }).then(data);
export const register = (body) => api.post('/admin/register', body).then(data);
export const me = () => api.get('/admin/me').then((r) => r.data.user);
export const listUsers = () => api.get('/admin/users').then((r) => r.data.users);
export const deleteUser = (id) => api.delete(`/admin/users/${id}`);

// Restaurant
export const getRestaurant = () => api.get('/admin/restaurant').then((r) => r.data.restaurant);
export const updateRestaurant = (body) => api.put('/admin/restaurant', body).then((r) => r.data.restaurant);
const upload = (path, file) => {
  const form = new FormData();
  form.append('image', file);
  return api.post(path, form).then(data);
};
export const uploadLogo = (file) => upload('/admin/restaurant/logo', file).then((d) => d.restaurant);
export const uploadCover = (file) => upload('/admin/restaurant/cover', file).then((d) => d.restaurant);
export const uploadImage = (file) => upload('/admin/uploads', file).then((d) => d.url);
export const aiRestaurantDescription = (description) =>
  api.post('/admin/restaurant/ai-description', { description }).then((r) => r.data.description);
export const downloadQr = (format) =>
  api.get(`/admin/restaurant/qr?format=${format}`, { responseType: 'blob' }).then((r) => r.data);

// Categories
export const listCategories = () => api.get('/admin/categories').then((r) => r.data.categories);
export const createCategory = (body) => api.post('/admin/categories', body).then((r) => r.data.category);
export const updateCategory = (id, body) => api.put(`/admin/categories/${id}`, body).then((r) => r.data.category);
export const deleteCategory = (id) => api.delete(`/admin/categories/${id}`);
export const reorderCategories = (ids) => api.put('/admin/categories/reorder', { ids }).then((r) => r.data.categories);

// Items
export const listItems = (params) => api.get('/admin/items', { params }).then((r) => r.data.items);
export const createItem = (body) => api.post('/admin/items', body).then((r) => r.data.item);
export const updateItem = (id, body) => api.put(`/admin/items/${id}`, body).then((r) => r.data.item);
export const deleteItem = (id) => api.delete(`/admin/items/${id}`);
export const reorderItems = (ids) => api.put('/admin/items/reorder', { ids });
export const aiDescription = (id) => api.post(`/admin/items/${id}/ai-description`).then((r) => r.data.ai_description);
export const aiDescriptionsBulk = (body = {}) => api.post('/admin/items/ai-descriptions', body, { timeout: 300_000 }).then(data);

// Cross-sells
export const listCrossSells = () => api.get('/admin/cross-sells').then((r) => r.data.rules);
export const createCrossSell = (body) => api.post('/admin/cross-sells', body).then((r) => r.data.rule);
export const updateCrossSell = (id, body) => api.put(`/admin/cross-sells/${id}`, body).then((r) => r.data.rule);
export const deleteCrossSell = (id) => api.delete(`/admin/cross-sells/${id}`);
