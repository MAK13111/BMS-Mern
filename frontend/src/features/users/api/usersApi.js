import apiRequest from '../../../shared/api/httpClient.js';

export const usersApi = {
  list: () => apiRequest('/api/users'),
  create: (payload) => apiRequest('/api/users', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/api/users/${id}`, { method: 'PATCH', body: payload }),
  resetPassword: (id, payload) =>
    apiRequest(`/api/users/${id}/password`, { method: 'PATCH', body: payload }),
  updatePermissions: (id, payload) =>
    apiRequest(`/api/users/${id}/permissions`, { method: 'PATCH', body: payload }),
  remove: (id) => apiRequest(`/api/users/${id}`, { method: 'DELETE' }),
};

export default usersApi;
