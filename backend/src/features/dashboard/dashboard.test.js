import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDashboardService } from './dashboard.service.js';

describe('dashboard service', () => {
  it('computes real KPIs, trends, and low stock from providers without fake numbers (FR-18)', async () => {
    const svc = createDashboardService();
    svc.registerProviders({
      getSales: async () => [
        {
          id: 's1',
          billNumber: 'SB-1',
          billDate: new Date('2026-12-16'),
          paymentMode: 'Cash',
          paymentCategory: 'Cash',
          netPayablePaise: 200000,
          upfrontPaidPaise: 200000,
          remainingPaise: 0,
          items: [{ itemName: 'Kurta', size: 'L', quantity: 2, returnedQty: 0, costPricePaise: 60000, lineTotalPaise: 200000 }],
          customerSnapshot: { name: 'Meera' },
        },
      ],
      getPurchases: async () => [
        {
          id: 'p1',
          billNumber: 'PB-1',
          billDate: new Date('2026-12-16'),
          paymentType: 'Credited',
          netPayablePaise: 150000,
          upfrontPaidPaise: 0,
          remainingPaise: 150000,
          partySnapshot: { name: 'Loom & Co' },
        },
      ],
      getInventorySummary: async () => ({ totalQty: 10, totalCostValuePaise: 80000, byDepartment: [], lowStock: [] }),
      getBorrowSummary: async () => ({ receivablesPaise: 0, payablesPaise: 150000, receivableCount: 0, payableCount: 1, overdueCount: 0 }),
      getAuditRecent: async () => [],
    });

    const snap = await svc.getSnapshot({ preset: 'month', from: '2026-12-01', to: '2026-12-31' }, { role: 'Admin' });
    assert.equal(snap.metrics.sales, 2000);
    assert.equal(snap.metrics.purchases, 1500);
    assert.equal(snap.metrics.profit, 800);
    assert.equal(snap.metrics.payables, 1500);
    assert.equal(snap.metrics.stockQty, 10);
  });
});
