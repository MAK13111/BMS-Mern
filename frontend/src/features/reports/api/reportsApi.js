import apiRequest from '../../../shared/api/httpClient.js';

export const reportsApi = {
  getAnalytics(params = {}) {
    const qs = new URLSearchParams();
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    return apiRequest(`/api/reports/analytics?${qs.toString()}`);
  },
  getMonthly(year) {
    return apiRequest(`/api/reports/monthly?year=${encodeURIComponent(year)}`);
  },
  getProfit(params = {}) {
    const qs = new URLSearchParams();
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    return apiRequest(`/api/reports/profit?${qs.toString()}`);
  },
};

export default reportsApi;
