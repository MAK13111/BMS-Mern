import apiRequest from '../../../shared/api/httpClient.js';

export const customersApi = {
  list: (search = '') =>
    apiRequest(search ? `/api/customers?search=${encodeURIComponent(search)}` : '/api/customers'),
  getHistory: (id) => apiRequest(`/api/customers/${id}/history`),
  create: (payload) => apiRequest('/api/customers', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/api/customers/${id}`, { method: 'PATCH', body: payload }),
};

export default customersApi;
