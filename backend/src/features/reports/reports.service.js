function toInr(paise = 0) {
  return Math.round(((Number(paise) || 0) / 100) * 100) / 100;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function createReportsService() {
  const providers = {
    getPurchases: async () => [],
    getSales: async () => [],
    getExchanges: async () => [],
  };

  function registerProviders(next) {
    Object.assign(providers, next);
  }

  async function getAnalytics({ from = '', to = '' } = {}, actor = null) {
    const [allPurchases, sales, exchanges] = await Promise.all([
      providers.getPurchases({ startDate: from, endDate: to, includeDeleted: true }),
      providers.getSales({ startDate: from, endDate: to }),
      providers.getExchanges({ startDate: from, endDate: to }),
    ]);

    const activePurchases = allPurchases.filter((p) => !p.isDeleted);
    const deletedPurchases =
      actor?.role === 'Admin' ? allPurchases.filter((p) => p.isDeleted) : [];

    const purchaseRows = activePurchases.map((p) => ({
      id: p.id,
      bill: p.billNumber,
      date: p.billDate,
      party: p.partySnapshot?.name || 'Supplier',
      mode: p.paymentType,
      amount: toInr(p.netPayablePaise),
      status: p.paymentType === 'Cash' || (p.remainingPaise || 0) === 0 ? 'Paid' : 'Partial',
    }));

    const saleRows = sales.map((s) => ({
      id: s.id,
      bill: s.billNumber,
      date: s.billDate,
      party: s.customerSnapshot?.name || 'Walk-in customer',
      mode: s.paymentMode,
      amount: toInr(s.netPayablePaise),
      status: s.paymentCategory === 'Cash' || (s.remainingPaise || 0) === 0 ? 'Paid' : 'Partial',
    }));

    const replaceRows = exchanges.map((e) => ({
      id: e.id,
      ref: e.exchangeNumber,
      date: e.exchangeDate,
      returned: (e.returnedItems || []).map((i) => `${i.itemName} (${i.size || 'Std'})`).join(', '),
      given: (e.newItems || []).map((i) => `${i.itemName} (${i.size || 'Std'})`).join(', '),
      diff: toInr(e.netDifferencePaise),
    }));

    const soldItems = [];
    for (const s of sales) {
      for (const it of s.items || []) {
        soldItems.push({
          id: `${s.id}-${it.unitBarcodeId || it.oldDataItemId || it.itemName}`,
          barcode: it.barcode || '—',
          item: `${it.itemName}${it.size ? ` (${it.size})` : ''}`,
          bill: s.billNumber,
          date: s.billDate,
          qty: it.quantity,
          net: toInr(it.lineTotalPaise),
        });
      }
    }

    const deletedRows = deletedPurchases.map((p) => ({
      id: p.id,
      bill: p.billNumber,
      date: p.deletedAt || p.billDate,
      party: p.partySnapshot?.name || 'Supplier',
      amount: toInr(p.netPayablePaise),
      reason: 'Soft-deleted purchase bill',
    }));

    const totalPurchases = purchaseRows.reduce((s, r) => s + r.amount, 0);
    const totalSales = saleRows.reduce((s, r) => s + r.amount, 0);
    const totalItemsSold = soldItems.reduce((s, r) => s + (r.qty || 0), 0);

    return {
      summary: {
        totalPurchases,
        totalSales,
        totalItemsSold,
        exchangesCount: replaceRows.length,
      },
      purchaseBills: purchaseRows,
      saleBills: saleRows,
      replaceBills: replaceRows,
      soldItems,
      deletedBills: deletedRows,
    };
  }

  async function getMonthlyReport(year = new Date().getFullYear()) {
    const yr = Number(year) || new Date().getFullYear();
    const startDate = `${yr}-01-01`;
    const endDate = `${yr}-12-31`;

    const [purchases, sales] = await Promise.all([
      providers.getPurchases({ startDate, endDate, includeDeleted: false }),
      providers.getSales({ startDate, endDate }),
    ]);

    const buckets = MONTHS.map((m) => ({
      month: m,
      purchases: 0,
      sales: 0,
      profit: 0,
      itemsSold: 0,
    }));

    for (const p of purchases) {
      const m = new Date(p.billDate).getMonth();
      if (buckets[m]) {
        buckets[m].purchases += toInr(p.netPayablePaise);
      }
    }

    for (const s of sales) {
      const m = new Date(s.billDate).getMonth();
      if (!buckets[m]) continue;
      buckets[m].sales += toInr(s.netPayablePaise);
      let costPaise = 0;
      for (const it of s.items || []) {
        buckets[m].itemsSold += it.quantity || 0;
        costPaise += Math.max(0, (it.quantity || 0) - (it.returnedQty || 0)) * (it.costPricePaise || 0);
      }
      buckets[m].profit += toInr((s.netPayablePaise || 0) - costPaise);
    }

    return { year: yr, months: buckets };
  }

  async function getProfitReport({ from = '', to = '' } = {}) {
    const sales = await providers.getSales({ startDate: from, endDate: to });
    const lines = [];
    let totalCostPaise = 0;
    let totalSalesPaise = 0;

    for (const s of sales) {
      for (const it of s.items || []) {
        const activeQty = Math.max(0, (it.quantity || 0) - (it.returnedQty || 0));
        const costPaise = activeQty * (it.costPricePaise || 0);
        const netSalePaise = it.lineTotalPaise || 0;
        const profitPaise = netSalePaise - costPaise;
        totalCostPaise += costPaise;
        totalSalesPaise += netSalePaise;
        lines.push({
          id: `${s.id}-${it.unitBarcodeId || it.oldDataItemId || it.itemName}`,
          bill: s.billNumber,
          date: s.billDate,
          item: `${it.itemName}${it.size ? ` (${it.size})` : ''}`,
          qty: activeQty,
          cost: toInr(costPaise),
          netSale: toInr(netSalePaise),
          profit: toInr(profitPaise),
        });
      }
    }

    const totalProfitPaise = totalSalesPaise - totalCostPaise;
    const marginPct = totalSalesPaise > 0 ? (totalProfitPaise * 100) / totalSalesPaise : 0;

    return {
      summary: {
        totalCost: toInr(totalCostPaise),
        totalSales: toInr(totalSalesPaise),
        totalProfit: toInr(totalProfitPaise),
        marginPct: Number(marginPct.toFixed(1)),
      },
      lines,
    };
  }

  return {
    registerProviders,
    getAnalytics,
    getMonthlyReport,
    getProfitReport,
  };
}

const reportsService = createReportsService();
export default reportsService;
