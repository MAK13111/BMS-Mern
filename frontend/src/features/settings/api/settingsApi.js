import apiRequest from '../../../shared/api/httpClient.js';

export const settingsApi = {
  getSettings: () => apiRequest('/api/settings'),
  updateShop: (payload) => apiRequest('/api/settings/shop', { method: 'PUT', body: payload }),
  updatePrinter: (payload) => apiRequest('/api/settings/printer', { method: 'PUT', body: payload }),
  getBarcodeCounter: () => apiRequest('/api/settings/barcode-counter'),
  updateBarcodeCounter: (payload) =>
    apiRequest('/api/settings/barcode-counter', { method: 'PUT', body: payload }),
};

export default settingsApi;
