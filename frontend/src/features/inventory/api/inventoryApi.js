import apiRequest from '../../../shared/api/httpClient.js';

export const inventoryApi = {
  listItems(params = {}) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.departmentId) qs.set('departmentId', params.departmentId);
    return apiRequest(`/api/inventory/items?${qs.toString()}`);
  },
  updateThreshold(id, minStockThreshold) {
    return apiRequest(`/api/inventory/items/${id}/threshold`, {
      method: 'PATCH',
      body: { minStockThreshold },
    });
  },
  updateItem(id, payload) {
    return apiRequest(`/api/inventory/items/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },
  getValuation() {
    return apiRequest('/api/inventory/valuation');
  },
  listOldData(q = '') {
    const qs = q ? `?q=${encodeURIComponent(q)}` : '';
    return apiRequest(`/api/inventory/old-data${qs}`);
  },
  listLabels(purchaseBillId = '') {
    const qs = purchaseBillId ? `?purchaseBillId=${encodeURIComponent(purchaseBillId)}` : '';
    return apiRequest(`/api/inventory/labels${qs}`);
  },
};

export default inventoryApi;
