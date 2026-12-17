import {
  ArrowRight,
  BadgeIndianRupee,
  Banknote,
  Boxes,
  CircleAlert,
  CircleCheck,
  CircleDollarSign,
  HandCoins,
  Layers3,
  PackageX,
  Plus,
  RefreshCcw,
  RefreshCw,
  ScanBarcode,
  ShoppingBag,
  ShoppingCart,
  Tag,
  TrendingUp,
  Undo2,
  UsersRound,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { ChartCard } from '@/shared/components/chart-card';
import { DataTable } from '@/shared/components/data-table';
import { DateRangePicker, getPresetRange } from '@/shared/components/date-range-picker';
import { EmptyState } from '@/shared/components/empty-state';
import { KpiCard } from '@/shared/components/kpi-card';
import { PageHeader } from '@/shared/components/page-header';
import { StatusChip } from '@/shared/components/status-chip';
import { formatDate, formatINR, formatNumberIN, formatTime, initials, pluralize } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import dashboardApi from '../api/dashboardApi.js';
import {
  MonthlyProfitChart,
  PaymentModeChart,
  SalesTrendChart,
} from '../components/DashboardCharts.jsx';

const QUICK_ACTIONS = [
  { label: 'New Sale', to: '/sales/new', icon: ScanBarcode, primary: true },
  { label: 'New Purchase', to: '/purchases/new', icon: ShoppingCart },
  { label: 'Replace', to: '/sales/exchanges', icon: RefreshCcw },
  { label: 'Sales Return', to: '/sales/returns', icon: Undo2 },
  { label: 'Barcode Labels', to: '/purchases/barcode-labels', icon: Tag },
];

const TONE_TILE = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  sand: 'bg-sand-50 text-sand-700 ring-sand-200/80',
  clay: 'bg-clay-50 text-clay-700 ring-clay-200/80',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function DashboardPage() {
  const { currentUser } = useAuth();
  const [range, setRange] = useState(() => getPresetRange('month'));
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getSnapshot({
        preset: range.preset,
        from: range.from,
        to: range.to,
      });
      setSnapshot(res.data || null);
    } catch (err) {
      setError(err?.message || 'Unable to load dashboard metrics from MongoDB.');
    } finally {
      setLoading(false);
    }
  }, [range.from, range.preset, range.to]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const firstName = (currentUser?.name || 'Owner').split(/\s+/)[0];
  const metrics = snapshot?.metrics || {
    sales: 0,
    purchases: 0,
    profit: 0,
    canSeeProfit: false,
    cashSales: 0,
    creditSales: 0,
    creditPurchases: 0,
    receivables: 0,
    receivableCount: 0,
    payables: 0,
    payableCount: 0,
    stockQty: 0,
    stockValue: 0,
  };

  const recentSaleColumns = [
    {
      id: 'bill',
      header: 'Bill',
      sortValue: (row) => row.billNumber,
      cell: (row) => (
        <div>
          <p className="font-mono text-[12px] font-bold text-ink">{row.billNumber}</p>
          <p className="mt-0.5 text-[11px] text-muted">{formatDate(row.date)}</p>
        </div>
      ),
    },
    {
      id: 'customer',
      header: 'Customer',
      cell: (row) => <span className="font-semibold text-ink">{row.customer}</span>,
    },
    {
      id: 'mode',
      header: 'Mode',
      cell: (row) => <span className="text-[12px] font-medium text-muted">{row.mode}</span>,
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (row) => row.amount,
      cell: (row) => <span className="tnum font-bold text-ink">{formatINR(row.amount)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => <StatusChip status={row.status} />,
    },
  ];

  const recentPurchaseColumns = [
    {
      id: 'bill',
      header: 'Bill',
      cell: (row) => (
        <div>
          <p className="font-mono text-[12px] font-bold text-ink">{row.billNumber}</p>
          <p className="mt-0.5 text-[11px] text-muted">
            {formatDate(row.date)} · {row.mode}
          </p>
        </div>
      ),
    },
    {
      id: 'supplier',
      header: 'Supplier',
      cell: (row) => <span className="font-semibold text-ink">{row.supplier}</span>,
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'right',
      sortValue: (row) => row.amount,
      cell: (row) => <span className="tnum font-bold text-ink">{formatINR(row.amount)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => <StatusChip status={row.status} />,
    },
  ];

  const todaySummary = snapshot?.todaySummary || {
    sales: 0,
    bills: 0,
    itemsSold: 0,
    averageBill: 0,
    counterCollected: 0,
    creditGiven: 0,
  };

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow={`Overview · ${range.label}`}
        title={`Good day, ${firstName}`}
        description={`Live store numbers from ${formatDate(range.from)} to ${formatDate(range.to)}.`}
        actions={
          <>
            <DateRangePicker value={range} onChange={setRange} align="end" />
            <Button asChild>
              <Link to="/sales/new">
                <Plus className="size-4" aria-hidden="true" />
                New Sale
              </Link>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2" aria-label="Quick actions">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Button
              key={action.label}
              asChild
              variant={action.primary ? 'dark' : 'outline'}
              size="sm"
              className="h-10"
            >
              <Link to={action.to}>
                <Icon className="size-4" aria-hidden="true" />
                {action.label}
              </Link>
            </Button>
          );
        })}
      </div>

      {error ? (
        <section className="card-surface">
          <EmptyState
            tone="error"
            icon={CircleAlert}
            title="Could not load dashboard metrics"
            description={error}
            action={
              <Button onClick={loadSnapshot}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Retry
              </Button>
            }
          />
        </section>
      ) : (
        <>
          <section
            aria-label="Key performance indicators"
            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5"
          >
            <KpiCard title="Sales" value={formatINR(metrics.sales)} icon={ShoppingBag} tone="brand" loading={loading} />
            <KpiCard title="Purchases" value={formatINR(metrics.purchases)} icon={ShoppingCart} tone="sand" loading={loading} />
            <KpiCard
              title="Profit"
              value={metrics.canSeeProfit ? formatINR(metrics.profit) : 'Restricted'}
              icon={TrendingUp}
              tone="brand"
              hint={metrics.canSeeProfit ? 'Gross margin on sold items' : 'Admin or Profit Report permission'}
              loading={loading}
            />
            <KpiCard title="Cash Sales" value={formatINR(metrics.cashSales)} icon={Banknote} tone="slate" loading={loading} />
            <KpiCard title="Credit Sales" value={formatINR(metrics.creditSales)} icon={Wallet} tone="sky" loading={loading} />
            <KpiCard title="Credit Purchases" value={formatINR(metrics.creditPurchases)} icon={CircleDollarSign} tone="sand" loading={loading} />
            <KpiCard
              title="All-Time Receivables"
              value={formatINR(metrics.receivables)}
              icon={HandCoins}
              tone="slate"
              hint={`${metrics.receivableCount} open customer bill(s)`}
              loading={loading}
            />
            <KpiCard
              title="All-Time Payables"
              value={formatINR(metrics.payables)}
              icon={UsersRound}
              tone="sand"
              hint={`${metrics.payableCount} open supplier bill(s)`}
              loading={loading}
            />
            <KpiCard
              title="Stock Qty"
              value={`${formatNumberIN(metrics.stockQty)} pcs`}
              icon={Boxes}
              tone="brand"
              hint="New + Old Data stock"
              loading={loading}
            />
            <KpiCard
              title="Stock Value"
              value={formatINR(metrics.stockValue)}
              icon={BadgeIndianRupee}
              tone="brand"
              hint="Valued at purchase cost"
              loading={loading}
            />
          </section>

          {loading ? (
            <section className="grid gap-4 xl:grid-cols-12" aria-busy="true">
              <div className="card-surface p-6 xl:col-span-7">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="mt-6 h-[250px] w-full rounded-2xl" />
              </div>
              <div className="card-surface p-6 xl:col-span-5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-6 h-[250px] w-full rounded-2xl" />
              </div>
            </section>
          ) : (
            <>
              <section className="grid gap-4 xl:grid-cols-12">
                <SalesTrendChart
                  className="xl:col-span-7 2xl:col-span-6"
                  data={snapshot?.trend || []}
                  caption={`${formatDate(range.from)} – ${formatDate(range.to)}`}
                  salesTotal={metrics.sales}
                  purchasesTotal={metrics.purchases}
                />
                <MonthlyProfitChart
                  className="xl:col-span-5 2xl:col-span-3"
                  data={snapshot?.monthlyProfit || []}
                />
                <PaymentModeChart
                  className="xl:col-span-12 2xl:col-span-3"
                  data={snapshot?.paymentModes || []}
                />
              </section>

              <section className="grid gap-4 xl:grid-cols-12">
                <ChartCard
                  title="Top Selling Products"
                  subtitle="By revenue in the selected period"
                  className="xl:col-span-5"
                  contentClassName="mt-4"
                >
                  {(snapshot?.topProducts || []).length === 0 ? (
                    <EmptyState compact icon={ShoppingBag} title="No sales in period" description="Completed sales will rank top products here." />
                  ) : (
                    <ol className="space-y-3">
                      {snapshot.topProducts.map((product, index) => (
                        <li
                          key={product.id}
                          className="flex items-center gap-3 rounded-xl border border-transparent p-2 transition-colors hover:border-line hover:bg-canvas/50"
                        >
                          <span className="tnum w-4 shrink-0 text-center font-display text-[12px] font-bold text-muted">
                            {index + 1}
                          </span>
                          <span
                            className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold ring-1 ${TONE_TILE[product.tone] || TONE_TILE.brand}`}
                          >
                            {initials(product.name)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-bold text-ink">{product.name}</p>
                            <p className="mt-0.5 text-[11px] text-muted">{product.meta}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="tnum text-[13px] font-bold text-ink">
                              {formatINR(product.revenue, { decimals: false })}
                            </p>
                            <p className="tnum mt-0.5 text-[11px] text-muted">
                              {pluralize(product.units, 'pc')} sold
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </ChartCard>

                <div className="space-y-4 xl:col-span-3">
                  <ChartCard title="Stock Summary" subtitle="Units and value at cost" contentClassName="mt-4">
                    {(snapshot?.stockByDepartment || []).length === 0 ? (
                      <EmptyState compact icon={Boxes} title="No stock yet" description="Add a purchase bill to populate department stock." />
                    ) : (
                      <div className="space-y-2.5">
                        {snapshot.stockByDepartment.map((dept) => {
                          const totalQty = metrics.stockQty || 1;
                          const qtyShare = (dept.quantity / totalQty) * 100;
                          return (
                            <div key={dept.id}>
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="flex items-center gap-2 text-[12.5px] font-semibold text-ink-soft">
                                  <span
                                    className="size-2 rounded-full"
                                    style={{ backgroundColor: dept.color }}
                                    aria-hidden="true"
                                  />
                                  {dept.name}
                                </span>
                                <span className="tnum text-[12px] font-bold text-ink">
                                  {formatNumberIN(dept.quantity)} pcs
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas">
                                <div
                                  className="h-full rounded-full"
                                  style={{ width: `${qtyShare}%`, backgroundColor: dept.color }}
                                />
                              </div>
                              <p className="tnum mt-1 text-right text-[10.5px] text-muted">
                                {formatINR(dept.value, { decimals: false })}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </ChartCard>

                  <section className="card-surface p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-[15px] font-bold tracking-[-0.02em] text-ink">
                          Today&apos;s Business
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">Live counter snapshot</p>
                      </div>
                      <StatusChip status="Live" tone="success" />
                    </div>
                    <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line">
                      {[
                        { label: 'Sales', value: formatINR(todaySummary.sales, { decimals: false }) },
                        { label: 'Bills', value: String(todaySummary.bills) },
                        { label: 'Items sold', value: String(todaySummary.itemsSold) },
                        { label: 'Avg. bill', value: formatINR(todaySummary.averageBill, { decimals: false }) },
                        { label: 'Collected', value: formatINR(todaySummary.counterCollected, { decimals: false }) },
                        { label: 'Credit given', value: formatINR(todaySummary.creditGiven, { decimals: false }) },
                      ].map((item) => (
                        <div key={item.label} className="bg-surface px-3 py-2.5">
                          <dt className="text-[10px] font-semibold text-muted">{item.label}</dt>
                          <dd className="tnum mt-0.5 text-[12.5px] font-bold text-ink">{item.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                </div>

                <div className="space-y-3 xl:col-span-4">
                  <section className="card-surface p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-[15px] font-bold tracking-[-0.02em] text-ink">
                          Low Stock Alerts
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">Items at or below minimum threshold</p>
                      </div>
                      <StatusChip status={`${(snapshot?.lowStock || []).length} alerts`} tone={(snapshot?.lowStock || []).length ? 'warning' : 'success'} />
                    </div>
                    {(snapshot?.lowStock || []).length === 0 ? (
                      <p className="mt-4 text-xs text-muted">All stock items are above threshold.</p>
                    ) : (
                      <ul className="mt-4 space-y-2">
                        {snapshot.lowStock.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center gap-3 rounded-xl border border-amber-100 bg-amber-50/45 px-3 py-2.5"
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-surface text-amber-700 ring-1 ring-amber-100">
                              <PackageX className="size-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12.5px] font-bold text-ink">{item.name}</p>
                              <p className="mt-0.5 text-[11px] text-muted">{item.meta}</p>
                            </div>
                            <span className="tnum shrink-0 rounded-full bg-surface px-2.5 py-1 text-[10.5px] font-bold text-amber-800 ring-1 ring-amber-200/70">
                              {item.remaining} left · min {item.threshold}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="card-surface p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-[15px] font-bold tracking-[-0.02em] text-ink">
                          Recent Activity
                        </h2>
                        <p className="mt-0.5 text-xs text-muted">Latest database audit trail</p>
                      </div>
                      <Layers3 className="size-4 text-muted" aria-hidden="true" />
                    </div>
                    {(snapshot?.activities || []).length === 0 ? (
                      <p className="mt-4 text-xs text-muted">No recent audit events recorded yet.</p>
                    ) : (
                      <ul className="mt-4 space-y-1">
                        {snapshot.activities.map((activity) => (
                          <li key={activity.id} className="flex items-start gap-3 rounded-xl px-1 py-2">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                              <CircleCheck className="size-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[12px] font-bold leading-snug text-ink">{activity.title}</p>
                              <p className="mt-0.5 truncate text-[11px] leading-snug text-muted">
                                {activity.detail}
                              </p>
                            </div>
                            <span className="tnum shrink-0 text-[10.5px] font-medium text-muted">
                              {formatTime(activity.time)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </section>

              <section className="grid gap-4 2xl:grid-cols-2">
                <section className="card-surface min-w-0 overflow-hidden">
                  <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-1 pt-5">
                    <div>
                      <h2 className="font-display text-[15px] font-bold tracking-[-0.02em] text-ink">
                        Recent Sales
                      </h2>
                      <p className="mt-0.5 text-xs text-muted">Latest bills from MongoDB</p>
                    </div>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/sales/bills">
                        View all <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                  <DataTable
                    data={snapshot?.recentSales || []}
                    columns={recentSaleColumns}
                    rowKey={(row) => row.id}
                    pageSize={5}
                    compact
                    itemLabel="sales"
                  />
                </section>

                <section className="card-surface min-w-0 overflow-hidden">
                  <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-1 pt-5">
                    <div>
                      <h2 className="font-display text-[15px] font-bold tracking-[-0.02em] text-ink">
                        Recent Purchases
                      </h2>
                      <p className="mt-0.5 text-xs text-muted">Latest supplier bills from MongoDB</p>
                    </div>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/purchases/bills">
                        View all <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                  <DataTable
                    data={snapshot?.recentPurchases || []}
                    columns={recentPurchaseColumns}
                    rowKey={(row) => row.id}
                    pageSize={5}
                    compact
                    pagination={false}
                    itemLabel="purchases"
                  />
                  <div className="flex items-center gap-2 border-t border-line px-5 py-3 text-[11px] text-muted">
                    <Warehouse className="size-3.5 text-muted" aria-hidden="true" />
                    Connected to live MongoDB collections
                  </div>
                </section>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default DashboardPage;
