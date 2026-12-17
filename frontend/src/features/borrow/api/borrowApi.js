import apiRequest from '../../../shared/api/httpClient.js';

export const borrowApi = {
  list(params = {}) {
    const qs = new URLSearchParams();
    if (params.type) qs.set('type', params.type);
    if (params.status) qs.set('status', params.status);
    if (params.search) qs.set('search', params.search);
    return apiRequest(`/api/borrow?${qs.toString()}`);
  },
  listPayments(id) {
    return apiRequest(`/api/borrow/${id}/payments`);
  },
  recordPayment(id, payload) {
    return apiRequest(`/api/borrow/${id}/payments`, { method: 'POST', body: payload });
  },
};

export default borrowApi;
