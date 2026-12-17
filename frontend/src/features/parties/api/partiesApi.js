import apiRequest from '../../../shared/api/httpClient.js';

export const partiesApi = {
  listParties: (search = '') =>
    apiRequest(search ? `/api/parties?search=${encodeURIComponent(search)}` : '/api/parties'),
  createParty: (payload) => apiRequest('/api/parties', { method: 'POST', body: payload }),
  updateParty: (id, payload) =>
    apiRequest(`/api/parties/${id}`, { method: 'PATCH', body: payload }),
  deleteParty: (id) => apiRequest(`/api/parties/${id}`, { method: 'DELETE' }),

  listDepartments: (search = '') =>
    apiRequest(
      search
        ? `/api/parties/departments?search=${encodeURIComponent(search)}`
        : '/api/parties/departments'
    ),
  createDepartment: (payload) =>
    apiRequest('/api/parties/departments', { method: 'POST', body: payload }),
  updateDepartment: (id, payload) =>
    apiRequest(`/api/parties/departments/${id}`, { method: 'PATCH', body: payload }),
  deleteDepartment: (id) =>
    apiRequest(`/api/parties/departments/${id}`, { method: 'DELETE' }),
};

export default partiesApi;
