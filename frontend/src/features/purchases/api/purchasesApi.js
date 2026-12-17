import apiRequest from '../../../shared/api/httpClient.js';

export const purchasesApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.set(k, String(v));
      }
    });
    const qs = query.toString();
    return apiRequest(qs ? `/api/purchases?${qs}` : '/api/purchases');
  },
  getById: (id) => apiRequest(`/api/purchases/${id}`),
  getBarcodes: (id) => apiRequest(`/api/purchases/${id}/barcodes`),
  create: (payload) => apiRequest('/api/purchases', { method: 'POST', body: payload }),
  remove: (id) => apiRequest(`/api/purchases/${id}`, { method: 'DELETE' }),
};

export default purchasesApi;
