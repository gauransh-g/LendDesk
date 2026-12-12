import { api } from './client.js';

function buildQueryString(params) {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.category) qs.set('category', params.category);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

export const itemsApi = {
  list: (params = {}) => api.get(`/api/items${buildQueryString(params)}`),
  create: (payload) => api.post('/api/items', payload),
  update: (id, payload) => api.patch(`/api/items/${id}`, payload),
  remove: (id) => api.delete(`/api/items/${id}`),
};
