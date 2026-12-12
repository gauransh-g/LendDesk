import { api } from './client.js';

function buildQueryString(params) {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

export const loansApi = {
  list: (params = {}) => api.get(`/api/loans${buildQueryString(params)}`),
  create: (payload) => api.post('/api/loans', payload),
  returnLoan: (id) => api.patch(`/api/loans/${id}/return`),
};
