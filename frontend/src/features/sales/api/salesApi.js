import apiRequest from '../../../shared/api/httpClient.js';

export const salesApi = {
  lookupPosItem: (query) =>
    apiRequest(`/api/inventory/pos-lookup?q=${encodeURIComponent(query.trim())}`),
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.set(k, String(v));
    });
    const qs = query.toString();
    return apiRequest(qs ? `/api/sales?${qs}` : '/api/sales');
  },
  getById: (id) => apiRequest(`/api/sales/${id}`),
  create: (payload) => apiRequest('/api/sales', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/api/sales/${id}`, { method: 'PATCH', body: payload }),
};

export default salesApi;
