import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createReportsService } from './reports.service.js';

describe('reports service', () => {
  it('hides deleted purchase bills from Staff and aggregates monthly/profit reports (FR-19)', async () => {
    const svc = createReportsService();
    svc.registerProviders({
      getPurchases: async () => [
        { id: 'p1', billNumber: 'PB-1', billDate: new Date('2026-12-10'), paymentType: 'Cash', netPayablePaise: 10000, remainingPaise: 0, isDeleted: false, partySnapshot: { name: 'Sup A' } },
        { id: 'p2', billNumber: 'PB-2', billDate: new Date('2026-12-11'), paymentType: 'Cash', netPayablePaise: 5000, remainingPaise: 0, isDeleted: true, deletedAt: new Date('2026-12-12'), partySnapshot: { name: 'Sup B' } },
      ],
      getSales: async () => [
        { id: 's1', billNumber: 'SB-1', billDate: new Date('2026-12-15'), paymentMode: 'Cash', paymentCategory: 'Cash', netPayablePaise: 12000, remainingPaise: 0, items: [{ itemName: 'Shirt', size: 'M', quantity: 1, returnedQty: 0, costPricePaise: 7000, lineTotalPaise: 12000 }], customerSnapshot: { name: 'Cust' } },
      ],
      getExchanges: async () => [],
    });

    const staffView = await svc.getAnalytics({}, { role: 'User' });
    assert.equal(staffView.deletedBills.length, 0);
    assert.equal(staffView.purchaseBills.length, 1);

    const adminView = await svc.getAnalytics({}, { role: 'Admin' });
    assert.equal(adminView.deletedBills.length, 1);

    const profit = await svc.getProfitReport({});
    assert.equal(profit.summary.totalProfit, 50);
  });
});
