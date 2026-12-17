import apiRequest from '../../../shared/api/httpClient.js';

export const backupApi = {
  list: () => apiRequest('/api/backup'),
  create: () => apiRequest('/api/backup', { method: 'POST' }),
  download: (id) => apiRequest(`/api/backup/${id}/download`),
  restore: (id) => apiRequest(`/api/backup/${id}/restore`, { method: 'POST' }),
};

export default backupApi;
