import apiRequest from '../../../shared/api/httpClient.js';

export const accountingApi = {
  listLedgers: () => apiRequest('/api/accounting/ledgers'),
  createLedger: (payload) => apiRequest('/api/accounting/ledgers', { method: 'POST', body: payload }),
  updateLedger: (id, payload) =>
    apiRequest(`/api/accounting/ledgers/${id}`, { method: 'PATCH', body: payload }),
  deleteLedger: (id) => apiRequest(`/api/accounting/ledgers/${id}`, { method: 'DELETE' }),
  listVouchers: (type = '') =>
    apiRequest(`/api/accounting/vouchers${type ? `?type=${encodeURIComponent(type)}` : ''}`),
  createVoucher: (payload) => apiRequest('/api/accounting/vouchers', { method: 'POST', body: payload }),
  updateVoucher: (id, payload) =>
    apiRequest(`/api/accounting/vouchers/${id}`, { method: 'PATCH', body: payload }),
  getDayBook: (date = '') =>
    apiRequest(`/api/accounting/day-book${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  getLedgerStatement: ({ ledgerId, from = '', to = '' }) => {
    const qs = new URLSearchParams({ ledgerId });
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    return apiRequest(`/api/accounting/ledger-statement?${qs.toString()}`);
  },
  getTrialBalance: () => apiRequest('/api/accounting/trial-balance'),
  getBalanceSheet: () => apiRequest('/api/accounting/balance-sheet'),
  getProfitAndLoss: () => apiRequest('/api/accounting/profit-loss'),
};

export default accountingApi;
