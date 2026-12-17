import apiRequest from '../../../shared/api/httpClient.js';

export const authApi = {
  getSetupStatus: () => apiRequest('/api/auth/setup-status'),
  setupInitialAdmin: (payload) =>
    apiRequest('/api/auth/setup', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),
  me: () => apiRequest('/api/auth/me'),
};

export default authApi;
