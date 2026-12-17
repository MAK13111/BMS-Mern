import { useEffect, useState } from 'react';
import { Download, FileBarChart, Printer, ShoppingBag, ShoppingCart, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/features/auth';
import { ChartCard } from '@/shared/components/chart-card';
import { DataTable } from '@/shared/components/data-table';
import { DateRangePicker, getPresetRange } from '@/shared/components/date-range-picker';
import { KpiCard } from '@/shared/components/kpi-card';
import { PageHeader } from '@/shared/components/page-header';
import { StatusChip } from '@/shared/components/status-chip';
import { downloadCsv, printTableDocument } from '@/shared/lib/export';
import { formatCompactINR, formatDate, formatINR, formatNumberIN } from '@/shared/lib/utils';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import reportsApi from '../api/reportsApi.js';

function useCanExport() {
  const { isAdmin, permissions } = useAuth();
  return isAdmin || Boolean(permissions?.canExportReports);
}

export function AnalyticsReportPage() {
  const { isAdmin } = useAuth();
  const canExport = useCanExport();
  const { toast } = useToast();
  const [range, setRange] = useState(() => getPresetRange('month'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('purchases');

  useEffect(() => {
    let active = true;
    setLoading(true);
    reportsApi
      .getAnalytics({ from: range.from, to: range.to })
      .then((res) => {
        if (active) setData(res.data || null);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load analytics', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range.from, range.to, toast]);

  const summary = data?.summary || {
    totalPurchases: 0,
    totalSales: 0,
    totalItemsSold: 0,
    exchangesCount: 0,
  };

  function pickExport() {
    const map = {
      purchases: { label: 'Purchase Bills', rows: data?.purchaseBills || [], cols: ['bill', 'date', 'party', 'mode', 'amount', 'status'] },
      sales: { label: 'Sale Bills', rows: data?.saleBills || [], cols: ['bill', 'date', 'party', 'mode', 'amount', 'status'] },
      replace: { label: 'Replace Bills', rows: data?.replaceBills || [], cols: ['ref', 'date', 'returned', 'given', 'diff'] },
      'sold-items': { label: 'Sold Items', rows: data?.soldItems || [], cols: ['barcode', 'item', 'bill', 'date', 'qty', 'net'] },
      deleted: { label: 'Deleted Bills', rows: data?.deletedBills || [], cols: ['bill', 'date', 'party', 'amount', 'reason'] },
    };
    return map[activeTab] || map.purchases;
  }

  function handleExport() {
    if (!data) return;
    const picked = pickExport();
    downloadCsv(`bms-${activeTab}-${range.from}-to-${range.to}.csv`, picked.rows, picked.cols);
    toast({ title: `Exported ${picked.rows.length} rows to CSV`, variant: 'success' });
  }

  function handlePrint() {
    if (!data) return;
    const picked = pickExport();
    const ok = printTableDocument({
      title: `Analytics — ${picked.label}`,
      subtitle: `Period ${range.from} to ${range.to}`,
      headers: picked.cols,
      rows: picked.rows.map((r) => picked.cols.map((c) => r[c] ?? '')),
      numericFrom: picked.cols.length - 1,
    });
    if (!ok) toast({ title: 'Allow pop-ups to print the report', variant: 'warning' });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Reports · Analytics"
        title="Analytics"
        description="Inspect live Purchase Bills, Sale Bills, Replace Bills, Sold Items, and Deleted Bills."
        actions={
          <>
            <DateRangePicker value={range} onChange={setRange} align="end" />
            {canExport ? (
              <>
                <Button variant="outline" onClick={handleExport}>
                  <Download className="size-4" aria-hidden="true" />
                  Export CSV
                </Button>
                <Button variant="outline" onClick={handlePrint}>
                  <Printer className="size-4" aria-hidden="true" />
                  Print
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Total Purchases" value={formatINR(summary.totalPurchases)} icon={ShoppingCart} tone="sand" loading={loading} />
        <KpiCard title="Total Sales" value={formatINR(summary.totalSales)} icon={ShoppingBag} tone="brand" loading={loading} />
        <KpiCard title="Items Sold" value={`${formatNumberIN(summary.totalItemsSold)} pcs`} icon={FileBarChart} tone="sky" loading={loading} />
        <KpiCard title="Exchanges" value={`${formatNumberIN(summary.exchangesCount)} swaps`} icon={TrendingUp} tone="slate" loading={loading} />
      </section>

      <section className="card-surface p-5">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex-wrap">
            <TabsTrigger value="purchases">Purchase Bills</TabsTrigger>
            <TabsTrigger value="sales">Sale Bills</TabsTrigger>
            <TabsTrigger value="replace">Replace Bills</TabsTrigger>
            <TabsTrigger value="sold-items">Sold Items</TabsTrigger>
            {isAdmin ? <TabsTrigger value="deleted">Deleted Bills</TabsTrigger> : null}
          </TabsList>

          <TabsContent value="purchases">
            <DataTable
              loading={loading}
              searchable
              getSearchText={(r) => `${r.bill} ${r.party}`}
              data={data?.purchaseBills || []}
              rowKey={(r) => r.id}
              columns={[
                { id: 'bill', header: 'Bill #', cell: (r) => <span className="font-mono text-xs font-bold">{r.bill}</span> },
                { id: 'date', header: 'Date', cell: (r) => formatDate(r.date) },
                { id: 'party', header: 'Supplier', cell: (r) => r.party },
                { id: 'mode', header: 'Mode', cell: (r) => r.mode },
                { id: 'amount', header: 'Amount', align: 'right', cell: (r) => <span className="tnum font-bold">{formatINR(r.amount)}</span> },
                { id: 'status', header: 'Status', cell: (r) => <StatusChip status={r.status} /> },
              ]}
            />
          </TabsContent>

          <TabsContent value="sales">
            <DataTable
              loading={loading}
              searchable
              getSearchText={(r) => `${r.bill} ${r.party}`}
              data={data?.saleBills || []}
              rowKey={(r) => r.id}
              columns={[
                { id: 'bill', header: 'Bill #', cell: (r) => <span className="font-mono text-xs font-bold">{r.bill}</span> },
                { id: 'date', header: 'Date', cell: (r) => formatDate(r.date) },
                { id: 'party', header: 'Customer', cell: (r) => r.party },
                { id: 'mode', header: 'Mode', cell: (r) => r.mode },
                { id: 'amount', header: 'Net Sale', align: 'right', cell: (r) => <span className="tnum font-bold">{formatINR(r.amount)}</span> },
                { id: 'status', header: 'Status', cell: (r) => <StatusChip status={r.status} /> },
              ]}
            />
          </TabsContent>

          <TabsContent value="replace">
            <DataTable
              loading={loading}
              data={data?.replaceBills || []}
              rowKey={(r) => r.id}
              columns={[
                { id: 'ref', header: 'Exchange #', cell: (r) => <span className="font-mono text-xs font-bold">{r.ref}</span> },
                { id: 'date', header: 'Date', cell: (r) => formatDate(r.date) },
                { id: 'returned', header: 'Returned Item', cell: (r) => r.returned },
                { id: 'given', header: 'New Item', cell: (r) => r.given },
                { id: 'diff', header: 'Net Diff', align: 'right', cell: (r) => <span className="tnum font-bold">{formatINR(r.diff)}</span> },
              ]}
            />
          </TabsContent>

          <TabsContent value="sold-items">
            <DataTable
              loading={loading}
              searchable
              getSearchText={(r) => `${r.barcode} ${r.item} ${r.bill}`}
              data={data?.soldItems || []}
              rowKey={(r) => r.id}
              columns={[
                { id: 'barcode', header: 'Barcode / Code', cell: (r) => <span className="font-mono text-xs">{r.barcode}</span> },
                { id: 'item', header: 'Item', cell: (r) => <span className="font-semibold">{r.item}</span> },
                { id: 'bill', header: 'Sale Bill #', cell: (r) => r.bill },
                { id: 'date', header: 'Date', cell: (r) => formatDate(r.date) },
                { id: 'qty', header: 'Qty', align: 'right', cell: (r) => r.qty },
                { id: 'net', header: 'Net Amount', align: 'right', cell: (r) => <span className="tnum font-bold">{formatINR(r.net)}</span> },
              ]}
            />
          </TabsContent>

          {isAdmin ? (
            <TabsContent value="deleted">
              <DataTable
                loading={loading}
                data={data?.deletedBills || []}
                rowKey={(r) => r.id}
                columns={[
                  { id: 'bill', header: 'Bill #', cell: (r) => <span className="font-mono text-xs font-bold">{r.bill}</span> },
                  { id: 'date', header: 'Deleted On', cell: (r) => formatDate(r.date) },
                  { id: 'party', header: 'Supplier', cell: (r) => r.party },
                  { id: 'reason', header: 'Status', cell: (r) => r.reason },
                  { id: 'amount', header: 'Amount', align: 'right', cell: (r) => <span className="tnum font-bold">{formatINR(r.amount)}</span> },
                ]}
              />
            </TabsContent>
          ) : null}
        </Tabs>
      </section>
    </div>
  );
}

export function MonthlyReportPage() {
  const canExport = useCanExport();
  const { toast } = useToast();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [months, setMonths] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reportsApi
      .getMonthly(year)
      .then((res) => {
        if (active) setMonths(res.data?.months || []);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load monthly report', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, toast]);

  function handleExportCsv() {
    downloadCsv(`bms-monthly-report-${year}.csv`, months, [
      'month',
      'purchases',
      'sales',
      'profit',
      'itemsSold',
    ]);
    toast({ title: `Exported ${months.length} months to CSV`, variant: 'success' });
  }

  function handlePrint() {
    const ok = printTableDocument({
      title: `Monthly Report — ${year}`,
      subtitle: 'Purchases, Sales, Profit, and Items Sold by month',
      headers: ['Month', 'Purchases (₹)', 'Sales (₹)', 'Profit (₹)', 'Items Sold'],
      rows: months.map((m) => [
        `${m.month} ${year}`,
        Number(m.purchases || 0).toFixed(2),
        Number(m.sales || 0).toFixed(2),
        Number(m.profit || 0).toFixed(2),
        m.itemsSold || 0,
      ]),
      numericFrom: 1,
    });
    if (!ok) toast({ title: 'Allow pop-ups to print the report', variant: 'warning' });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Reports · Yearly Comparison"
        title="Monthly Report"
        description="Compare live Purchases, Sales, Profit, and Items Sold month by month."
        actions={
          <>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2026">FY 2026</SelectItem>
                <SelectItem value="2025">FY 2025</SelectItem>
                <SelectItem value="2024">FY 2024</SelectItem>
              </SelectContent>
            </Select>
            {canExport ? (
              <>
                <Button variant="outline" onClick={handleExportCsv}>
                  <Download className="size-4" aria-hidden="true" />
                  Export CSV
                </Button>
                <Button variant="outline" onClick={handlePrint}>
                  <Printer className="size-4" aria-hidden="true" />
                  Print
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <ChartCard title={`Monthly Purchases vs Sales (${year})`} subtitle="Live monthly database aggregation">
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months}>
              <CartesianGrid vertical={false} stroke="#e8ede9" strokeDasharray="3 5" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: '#788883', fontSize: 11 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: '#788883', fontSize: 11 }} tickFormatter={formatCompactINR} />
              <Tooltip formatter={(value) => formatINR(value)} />
              <Bar dataKey="sales" name="Sales" fill="#0f7a68" radius={[6, 6, 0, 0]} />
              <Bar dataKey="purchases" name="Purchases" fill="#cf9f5c" radius={[6, 6, 0, 0]} />
              <Bar dataKey="profit" name="Profit" fill="#4fb09b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          pagination={false}
          data={months}
          rowKey={(r) => r.month}
          columns={[
            { id: 'month', header: 'Month', cell: (r) => <span className="font-bold text-ink">{r.month} {year}</span> },
            { id: 'purchases', header: 'Purchases', align: 'right', cell: (r) => <span className="tnum">{formatINR(r.purchases)}</span> },
            { id: 'sales', header: 'Sales', align: 'right', cell: (r) => <span className="tnum font-semibold">{formatINR(r.sales)}</span> },
            { id: 'profit', header: 'Gross Profit', align: 'right', cell: (r) => <span className="tnum font-bold text-brand-700">{formatINR(r.profit)}</span> },
            { id: 'itemsSold', header: 'Items Sold', align: 'right', cell: (r) => <span className="tnum">{formatNumberIN(r.itemsSold)}</span> },
          ]}
        />
      </section>
    </div>
  );
}

export function ProfitReportPage() {
  const canExport = useCanExport();
  const { toast } = useToast();
  const [range, setRange] = useState(() => getPresetRange('month'));
  const [data, setData] = useState({ summary: { totalCost: 0, totalSales: 0, totalProfit: 0, marginPct: 0 }, lines: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reportsApi
      .getProfit({ from: range.from, to: range.to })
      .then((res) => {
        if (active && res.data) setData(res.data);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load profit report', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range.from, range.to, toast]);

  function handleExportCsv() {
    const rows = data.lines || [];
    downloadCsv(`bms-profit-report-${range.from}-to-${range.to}.csv`, rows, [
      'bill',
      'item',
      'qty',
      'cost',
      'netSale',
      'profit',
    ]);
    toast({ title: `Exported ${rows.length} profit lines to CSV`, variant: 'success' });
  }

  function handlePrint() {
    const s = data.summary || {};
    const ok = printTableDocument({
      title: 'Profit Report',
      subtitle: `Period ${range.from} to ${range.to} · Cost ₹${s.totalCost || 0} · Sales ₹${s.totalSales || 0} · Profit ₹${s.totalProfit || 0} (${s.marginPct || 0}%)`,
      headers: ['Bill #', 'Item Sold', 'Qty', 'Cost (₹)', 'Net Sale (₹)', 'Profit (₹)'],
      rows: (data.lines || []).map((l) => [
        l.bill,
        l.item,
        l.qty,
        Number(l.cost || 0).toFixed(2),
        Number(l.netSale || 0).toFixed(2),
        Number(l.profit || 0).toFixed(2),
      ]),
      numericFrom: 2,
    });
    if (!ok) toast({ title: 'Allow pop-ups to print the report', variant: 'warning' });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Reports · Profitability"
        title="Profit Report"
        description="Live line-by-line gross margin breakdown by sold item and bill."
        actions={
          <>
            <DateRangePicker value={range} onChange={setRange} align="end" />
            {canExport ? (
              <>
                <Button variant="outline" onClick={handleExportCsv}>
                  <Download className="size-4" aria-hidden="true" />
                  Export CSV
                </Button>
                <Button variant="outline" onClick={handlePrint}>
                  <Printer className="size-4" aria-hidden="true" />
                  Print
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Total Cost (COGS)" value={formatINR(data.summary.totalCost)} icon={ShoppingCart} tone="sand" loading={loading} />
        <KpiCard title="Total Sales" value={formatINR(data.summary.totalSales)} icon={ShoppingBag} tone="brand" loading={loading} />
        <KpiCard title="Total Profit" value={formatINR(data.summary.totalProfit)} icon={TrendingUp} tone="brand" loading={loading} />
        <KpiCard title="Profit Margin" value={`${data.summary.marginPct}%`} icon={FileBarChart} tone="sky" loading={loading} />
      </section>

      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          searchable
          getSearchText={(r) => `${r.bill} ${r.item}`}
          data={data.lines || []}
          rowKey={(r) => r.id}
          columns={[
            { id: 'bill', header: 'Bill #', cell: (r) => <span className="font-mono text-xs font-bold">{r.bill}</span> },
            { id: 'item', header: 'Item Sold', cell: (r) => <span className="font-semibold text-ink">{r.item}</span> },
            { id: 'qty', header: 'Qty', align: 'right', cell: (r) => r.qty },
            { id: 'cost', header: 'Cost', align: 'right', cell: (r) => <span className="tnum text-muted">{formatINR(r.cost)}</span> },
            { id: 'netSale', header: 'Net Sale', align: 'right', cell: (r) => <span className="tnum font-semibold">{formatINR(r.netSale)}</span> },
            { id: 'profit', header: 'Profit', align: 'right', cell: (r) => <span className="tnum font-bold text-brand-700">{formatINR(r.profit)}</span> },
          ]}
        />
      </section>
    </div>
  );
}
