function paiseToInr(paise = 0) {
  return Math.round(((Number(paise) || 0) / 100) * 100) / 100;
}

function toDayKey(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DEPT_COLORS = ['#0f7a68', '#cf9f5c', '#d05e3e', '#4fb09b', '#64748b'];
const TONES = ['brand', 'sand', 'sky', 'clay', 'slate'];

export function createDashboardService() {
  const providers = {
    getSales: async () => [],
    getPurchases: async () => [],
    getInventorySummary: async () => ({ totalQty: 0, totalCostValuePaise: 0, byDepartment: [], lowStock: [] }),
    getBorrowSummary: async () => ({ receivablesPaise: 0, payablesPaise: 0, receivableCount: 0, payableCount: 0, overdueCount: 0 }),
    getAuditRecent: async () => [],
  };

  function registerProviders(next) {
    Object.assign(providers, next);
  }

  async function getSnapshot({ preset = 'month', from = '', to = '' } = {}, actor = null) {
    const [allSales, allPurchases, invSummary, borrowSummary, recentAudits] = await Promise.all([
      providers.getSales({}),
      providers.getPurchases({ includeDeleted: false }),
      providers.getInventorySummary(actor),
      providers.getBorrowSummary(),
      providers.getAuditRecent(6),
    ]);

    const startMs = from ? new Date(from).setUTCHours(0, 0, 0, 0) : null;
    const endMs = to ? new Date(to).setUTCHours(23, 59, 59, 999) : null;

    const inRange = (dateVal) => {
      const t = new Date(dateVal).getTime();
      if (Number.isNaN(t)) return false;
      if (startMs !== null && t < startMs) return false;
      if (endMs !== null && t > endMs) return false;
      return true;
    };

    const sales = allSales.filter((s) => inRange(s.billDate));
    const purchases = allPurchases.filter((p) => inRange(p.billDate));

    let salesPaise = 0;
    let cashSalesPaise = 0;
    let creditSalesPaise = 0;
    let costOfGoodsPaise = 0;
    let cashOnlyPaise = 0;
    let onlineOnlyPaise = 0;
    let splitPaise = 0;
    let borrowBillPaise = 0;

    const productMap = new Map();

    for (const s of sales) {
      const net = s.netPayablePaise || 0;
      salesPaise += net;

      if (s.paymentCategory === 'Credited') {
        creditSalesPaise += net;
        borrowBillPaise += net;
        cashSalesPaise += s.upfrontPaidPaise || 0;
      } else {
        cashSalesPaise += net;
        if (s.paymentMode === 'Online') onlineOnlyPaise += net;
        else if (s.paymentMode === 'Split') splitPaise += net;
        else cashOnlyPaise += net;
      }

      for (const line of s.items || []) {
        const activeQty = Math.max(0, (line.quantity || 0) - (line.returnedQty || 0));
        costOfGoodsPaise += activeQty * (line.costPricePaise || 0);
        const key = `${line.itemName}::${line.size || ''}`;
        const cur = productMap.get(key) || {
          id: key,
          name: line.itemName,
          meta: line.size ? `Size ${line.size}` : 'Standard',
          units: 0,
          revenuePaise: 0,
        };
        cur.units += line.quantity || 0;
        cur.revenuePaise += line.lineTotalPaise || 0;
        productMap.set(key, cur);
      }
    }

    let purchasesPaise = 0;
    let creditPurchasesPaise = 0;
    for (const p of purchases) {
      purchasesPaise += p.netPayablePaise || 0;
      if (p.paymentType === 'Credited') {
        creditPurchasesPaise += p.netPayablePaise || 0;
      }
    }

    const canSeeProfit =
      !actor || actor.role === 'Admin' || actor.permissions?.canViewProfitReport === true;
    const profitPaise = canSeeProfit ? salesPaise - costOfGoodsPaise : 0;

    // Trend buckets grouped by day key in sorted chronological order
    const trendMap = new Map();
    for (const s of sales) {
      const k = toDayKey(s.billDate);
      if (!k) continue;
      const cur = trendMap.get(k) || { label: k.slice(5), fullDate: k, sales: 0, purchases: 0 };
      cur.sales += paiseToInr(s.netPayablePaise || 0);
      trendMap.set(k, cur);
    }
    for (const p of purchases) {
      const k = toDayKey(p.billDate);
      if (!k) continue;
      const cur = trendMap.get(k) || { label: k.slice(5), fullDate: k, sales: 0, purchases: 0 };
      cur.purchases += paiseToInr(p.netPayablePaise || 0);
      trendMap.set(k, cur);
    }
    const trend = Array.from(trendMap.values()).sort((a, b) =>
      a.fullDate.localeCompare(b.fullDate)
    );

    // 12-month profit across current year
    const currentYear = new Date().getFullYear();
    const monthlyProfit = MONTH_NAMES.map((m) => ({ month: m, profit: 0 }));
    for (const s of allSales) {
      const dt = new Date(s.billDate);
      if (dt.getFullYear() !== currentYear) continue;
      const monthIdx = dt.getMonth();
      const billCost = (s.items || []).reduce(
        (acc, it) => acc + Math.max(0, (it.quantity || 0) - (it.returnedQty || 0)) * (it.costPricePaise || 0),
        0
      );
      const netProfit = canSeeProfit ? (s.netPayablePaise || 0) - billCost : 0;
      monthlyProfit[monthIdx].profit += paiseToInr(netProfit);
    }

    // Today summary
    const todayStr = toDayKey(new Date());
    const todaySales = allSales.filter((s) => toDayKey(s.billDate) === todayStr);
    const todayTotalPaise = todaySales.reduce((a, b) => a + (b.netPayablePaise || 0), 0);
    const todayItemsSold = todaySales.reduce(
      (a, b) => a + (b.items || []).reduce((x, it) => x + (it.quantity || 0), 0),
      0
    );
    const todayCreditGiven = todaySales.reduce(
      (a, b) => a + (b.paymentCategory === 'Credited' ? b.remainingPaise || 0 : 0),
      0
    );
    const todayCollected = Math.max(0, todayTotalPaise - todayCreditGiven);

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.revenuePaise - a.revenuePaise)
      .slice(0, 5)
      .map((item, idx) => ({
        id: item.id,
        name: item.name,
        meta: item.meta,
        units: item.units,
        revenue: paiseToInr(item.revenuePaise),
        tone: TONES[idx % TONES.length],
      }));

    const stockByDepartment = (invSummary.byDepartment || []).map((dept, idx) => ({
      id: `dept-${idx}`,
      name: dept.departmentName,
      quantity: dept.quantity,
      value: paiseToInr(dept.costValuePaise || 0),
      color: DEPT_COLORS[idx % DEPT_COLORS.length],
    }));

    const mapSaleStatus = (bill) => {
      if (bill.paymentCategory === 'Cash' || (bill.remainingPaise || 0) === 0) return 'Paid';
      if (bill.dueDate && new Date(bill.dueDate) < new Date()) return 'Overdue';
      return (bill.upfrontPaidPaise || 0) > 0 ? 'Partial' : 'Pending';
    };

    const mapPurchaseStatus = (bill) => {
      if (bill.paymentType === 'Cash' || (bill.remainingPaise || 0) === 0) return 'Paid';
      if (bill.dueDate && new Date(bill.dueDate) < new Date()) return 'Overdue';
      return (bill.upfrontPaidPaise || 0) > 0 ? 'Partial' : 'Pending';
    };

    return {
      periodLabel: preset,
      metrics: {
        sales: paiseToInr(salesPaise),
        purchases: paiseToInr(purchasesPaise),
        profit: paiseToInr(profitPaise),
        canSeeProfit,
        cashSales: paiseToInr(cashSalesPaise),
        creditSales: paiseToInr(creditSalesPaise),
        creditPurchases: paiseToInr(creditPurchasesPaise),
        receivables: paiseToInr(borrowSummary.receivablesPaise || 0),
        receivableCount: borrowSummary.receivableCount || 0,
        payables: paiseToInr(borrowSummary.payablesPaise || 0),
        payableCount: borrowSummary.payableCount || 0,
        stockQty: invSummary.totalQty || 0,
        stockValue: paiseToInr(invSummary.totalCostValuePaise || 0),
      },
      trend,
      monthlyProfit,
      paymentModes: [
        { name: 'Cash', value: paiseToInr(cashOnlyPaise), color: '#0f7a68' },
        { name: 'Online / UPI', value: paiseToInr(onlineOnlyPaise), color: '#4fb09b' },
        { name: 'Split', value: paiseToInr(splitPaise), color: '#dcbe88' },
        { name: 'Borrow', value: paiseToInr(borrowBillPaise), color: '#64748b' },
      ],
      topProducts,
      stockByDepartment,
      lowStock: invSummary.lowStock || [],
      todaySummary: {
        sales: paiseToInr(todayTotalPaise),
        bills: todaySales.length,
        itemsSold: todayItemsSold,
        averageBill: todaySales.length > 0 ? paiseToInr(Math.round(todayTotalPaise / todaySales.length)) : 0,
        counterCollected: paiseToInr(todayCollected),
        creditGiven: paiseToInr(todayCreditGiven),
      },
      recentSales: allSales.slice(0, 8).map((s) => ({
        id: s.id,
        billNumber: s.billNumber,
        customer: s.customerSnapshot?.name || 'Walk-in customer',
        mode: s.paymentMode,
        amount: paiseToInr(s.netPayablePaise || 0),
        status: mapSaleStatus(s),
        date: toDayKey(s.billDate),
      })),
      recentPurchases: allPurchases.slice(0, 6).map((p) => ({
        id: p.id,
        billNumber: p.billNumber,
        supplier: p.partySnapshot?.name || 'Supplier',
        date: toDayKey(p.billDate),
        amount: paiseToInr(p.netPayablePaise || 0),
        status: mapPurchaseStatus(p),
        mode: p.paymentType,
      })),
      activities: recentAudits.map((a) => ({
        id: a.id,
        category: a.actionCategory,
        title: a.targetEntity || a.actionCategory,
        detail: a.summary,
        time: a.createdAt,
      })),
    };
  }

  return {
    registerProviders,
    getSnapshot,
  };
}

const dashboardService = createDashboardService();
export default dashboardService;
