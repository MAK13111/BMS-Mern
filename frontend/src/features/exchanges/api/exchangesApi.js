import apiRequest from '../../../shared/api/httpClient.js';

export const exchangesApi = {
  lookupSoldBarcode: (barcode) =>
    apiRequest(`/api/inventory/barcodes/${encodeURIComponent(barcode.trim())}/sold`),
  lookupAvailableItem: (query) =>
    apiRequest(`/api/inventory/pos-lookup?q=${encodeURIComponent(query.trim())}`),
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.set(k, String(v));
    });
    const qs = query.toString();
    return apiRequest(qs ? `/api/exchanges?${qs}` : '/api/exchanges');
  },
  create: (payload) => apiRequest('/api/exchanges', { method: 'POST', body: payload }),
};

export default exchangesApi;
