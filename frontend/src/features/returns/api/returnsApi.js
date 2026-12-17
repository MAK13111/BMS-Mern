import apiRequest from '../../../shared/api/httpClient.js';

export const returnsApi = {
  lookupAvailableBarcode: (barcode) =>
    apiRequest(`/api/inventory/barcodes/${encodeURIComponent(barcode.trim())}/available`),
  lookupSoldBarcode: (barcode) =>
    apiRequest(`/api/inventory/barcodes/${encodeURIComponent(barcode.trim())}/sold`),
  listPurchaseReturns: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.set(k, String(v));
    });
    const qs = query.toString();
    return apiRequest(qs ? `/api/returns/purchases?${qs}` : '/api/returns/purchases');
  },
  createPurchaseReturn: (payload) =>
    apiRequest('/api/returns/purchases', { method: 'POST', body: payload }),
  listSalesReturns: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query.set(k, String(v));
    });
    const qs = query.toString();
    return apiRequest(qs ? `/api/returns/sales?${qs}` : '/api/returns/sales');
  },
  createSalesReturn: (payload) =>
    apiRequest('/api/returns/sales', { method: 'POST', body: payload }),
};

export default returnsApi;
