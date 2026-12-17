import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard } from '@/shared/components/chart-card';
import { formatCompactINR, formatINR, formatNumberIN } from '@/shared/lib/utils';

function ChartTooltip({ active, payload, label, valueFormatter = formatINR }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="min-w-[168px] rounded-xl border border-line bg-surface/96 px-3.5 py-3 shadow-[0_18px_40px_-18px_rgba(19,35,31,0.35)] backdrop-blur">
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{label}</p>
      <div className="mt-2 space-y-1.5">
        {payload.map((entry, index) => {
          const value = Number(entry.value ?? 0);
          const color = entry.color ?? entry.payload?.fill ?? '#0f7a68';
          return (
            <div
              key={`${String(entry.name)}-${index}`}
              className="flex items-center justify-between gap-5 text-[11.5px]"
            >
              <span className="flex items-center gap-2 font-medium text-muted">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                {String(entry.name)}
              </span>
              <span className="tnum font-bold text-ink">{valueFormatter(value)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const AXIS_TICK = { fill: '#788883', fontSize: 10.5, fontWeight: 600 };
const GRID_COLOR = '#e8ede9';

export function SalesTrendChart({ data, caption, salesTotal, purchasesTotal, className }) {
  const gradientId = 'salesTrendFill';
  const purchaseGradientId = 'purchasesTrendFill';

  return (
    <ChartCard
      title="Sales vs Purchases"
      subtitle={caption}
      className={className}
      actions={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
            <span className="size-2 rounded-full bg-brand-600" aria-hidden="true" />
            Sales
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
            <span className="size-2 rounded-full bg-sand-400" aria-hidden="true" />
            Purchases
          </span>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
          <p className="tnum text-[11.5px] font-medium text-muted">
            Sales total <span className="ml-1 font-bold text-ink">{formatINR(salesTotal)}</span>
          </p>
          <p className="tnum text-[11.5px] font-medium text-muted">
            Purchases total{' '}
            <span className="ml-1 font-bold text-ink">{formatINR(purchasesTotal)}</span>
          </p>
          <p className="tnum ml-auto hidden text-[11px] font-medium text-muted sm:block">
            {formatNumberIN(data.length)} points
          </p>
        </div>
      }
    >
      <div
        className="h-[264px] w-full"
        role="img"
        aria-label={`Sales versus purchases trend. ${caption}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 4, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0f7a68" stopOpacity={0.26} />
                <stop offset="100%" stopColor="#0f7a68" stopOpacity={0} />
              </linearGradient>
              <linearGradient id={purchaseGradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#cf9f5c" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#cf9f5c" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={GRID_COLOR} strokeDasharray="3 5" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
              tickMargin={10}
              interval="preserveStartEnd"
              minTickGap={14}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={54}
              tick={AXIS_TICK}
              tickFormatter={(value) => formatCompactINR(value)}
            />
            <Tooltip
              cursor={{ stroke: '#cfd8d2', strokeDasharray: '4 4' }}
              content={<ChartTooltip />}
            />
            <Area
              type="monotone"
              dataKey="sales"
              name="Sales"
              stroke="#0f7a68"
              strokeWidth={2.4}
              fill={`url(#${gradientId})`}
              dot={false}
              activeDot={{ r: 4.5, stroke: '#ffffff', strokeWidth: 2.5 }}
            />
            <Area
              type="monotone"
              dataKey="purchases"
              name="Purchases"
              stroke="#cf9f5c"
              strokeWidth={2.2}
              fill={`url(#${purchaseGradientId})`}
              dot={false}
              activeDot={{ r: 4.5, stroke: '#ffffff', strokeWidth: 2.5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

export function MonthlyProfitChart({ data, className }) {
  const total = data.reduce((sum, point) => sum + point.profit, 0);
  const best = data.reduce(
    (top, point) => (point.profit > top.profit ? point : top),
    data[0] || { month: '—', profit: 0 }
  );

  return (
    <ChartCard
      title="Monthly Profit"
      subtitle="Profit after cost of goods · this calendar year"
      className={className}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px] text-muted">
          <span>
            Best month <span className="font-bold text-ink">{best.month}</span>
          </span>
          <span className="tnum">
            12-month total{' '}
            <span className="font-bold text-ink">{formatINR(total, { decimals: false })}</span>
          </span>
        </div>
      }
    >
      <div
        className="h-[220px] w-full"
        role="img"
        aria-label="Monthly profit bar chart for January to December."
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 6, right: 0, left: -18, bottom: 0 }}
            barCategoryGap="28%"
          >
            <CartesianGrid vertical={false} stroke={GRID_COLOR} strokeDasharray="3 5" />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
              tickMargin={8}
              interval={0}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              tick={AXIS_TICK}
              tickFormatter={(value) => formatCompactINR(value)}
            />
            <Tooltip
              cursor={{ fill: 'rgba(15,122,104,0.05)' }}
              content={<ChartTooltip valueFormatter={(value) => formatINR(value, { decimals: false })} />}
            />
            <Bar dataKey="profit" name="Profit" radius={[5, 5, 2, 2]} maxBarSize={18}>
              {data.map((entry, index) => (
                <Cell
                  key={entry.month}
                  fill={
                    index === data.length - 1
                      ? '#0f7a68'
                      : index % 2 === 0
                        ? '#a9dbcf'
                        : '#c7e9e0'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

export function PaymentModeChart({ data, className }) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0);
  return (
    <ChartCard
      title="Payment Modes"
      subtitle="How customers settled their bills"
      className={className}
      footer={
        <p className="tnum text-[11.5px] text-muted">
          Total collected &amp; credited{' '}
          <span className="ml-1 font-bold text-ink">{formatINR(total)}</span>
        </p>
      }
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center 2xl:flex-col 2xl:items-stretch">
        <div
          className="relative mx-auto h-[172px] w-[172px] shrink-0"
          role="img"
          aria-label="Payment mode breakdown donut chart."
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={58}
                outerRadius={82}
                paddingAngle={3}
                cornerRadius={5}
                stroke="none"
                startAngle={90}
                endAngle={-270}
              >
                {data.map((slice) => (
                  <Cell key={slice.name} fill={slice.color} />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.13em] text-muted">
              Total sales
            </span>
            <span className="tnum mt-1 font-display text-[17px] font-bold tracking-[-0.03em] text-ink">
              {formatCompactINR(total)}
            </span>
          </div>
        </div>

        <ul className="min-w-0 flex-1 space-y-2.5">
          {data.map((slice) => {
            const share = total > 0 ? (slice.value / total) * 100 : 0;
            return (
              <li key={slice.name} className="flex items-center gap-2.5">
                <span
                  className="size-2.5 shrink-0 rounded-[3px]"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12px] font-semibold text-ink-soft">
                      {slice.name}
                    </span>
                    <span className="tnum shrink-0 text-[11.5px] font-bold text-ink">
                      {share.toFixed(1)}%
                    </span>
                  </span>
                  <span className="tnum mt-0.5 block text-[10.5px] font-medium text-muted">
                    {formatINR(slice.value)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-3 text-[10.5px] leading-relaxed text-muted">
        Cash is {total > 0 ? formatNumberIN(Math.round((data[0].value / total) * 100)) : 0}% of sales; Borrow is shown in blue-grey.
      </p>
    </ChartCard>
  );
}
