import api from './api.js';

export const login = (email, password) => api.post('/platform/login', { email, password }).then((r) => r.data);
export const me = () => api.get('/platform/me').then((r) => r.data.admin);
export const listRestaurants = () => api.get('/platform/restaurants').then((r) => r.data.restaurants);
export const impersonate = (id) => api.post(`/platform/restaurants/${id}/impersonate`).then((r) => r.data.token);
export const deleteRestaurant = (id) => api.delete(`/platform/restaurants/${id}`).then((r) => r.data.deleted);
export const createRestaurant = (body) => api.post('/platform/restaurants', body).then((r) => r.data);
