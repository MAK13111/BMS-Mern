import apiRequest from '../../../shared/api/httpClient.js';

export const auditApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    });
    const qs = query.toString();
    return apiRequest(qs ? `/api/audit?${qs}` : '/api/audit');
  },
};

export default auditApi;
