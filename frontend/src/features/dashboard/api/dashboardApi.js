import apiRequest from '../../../shared/api/httpClient.js';

export const dashboardApi = {
  getSnapshot(params = {}) {
    const qs = new URLSearchParams();
    if (params.preset) qs.set('preset', params.preset);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    return apiRequest(`/api/dashboard?${qs.toString()}`);
  },
};

export default dashboardApi;
