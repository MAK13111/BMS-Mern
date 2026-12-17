import { formatDate, formatINR, formatTime } from '@/shared/lib/utils';
import { SHOP_INFO } from '@/shared/mock/shop';

const PAYMENT_LABEL = {
  cash: 'Cash',
  online: 'Online / UPI',
  split: 'Split (Cash + Online)',
  partial: 'Partial (Borrow balance)',
};

export function paymentSummary(receipt) {
  const mode = String(receipt.paymentMode || 'cash').toLowerCase();
  if (mode === 'cash') return [{ label: 'Cash received', value: receipt.cashPaid ?? receipt.total }];
  if (mode === 'online') {
    return [{ label: 'Online / UPI received', value: receipt.onlinePaid ?? receipt.total }];
  }
  if (mode === 'split') {
    return [
      { label: 'Cash', value: receipt.cashPaid ?? 0 },
      { label: 'Online / UPI', value: receipt.onlinePaid ?? 0 },
    ];
  }
  return [
    { label: 'Paid upfront', value: receipt.upfront ?? 0 },
    { label: 'Balance due', value: receipt.amountDue ?? 0, muted: true },
  ];
}

/** Normalize a backend SaleBill object into the receipt presentation format. */
export function normalizeBillToReceipt(bill, shopInfo = SHOP_INFO) {
  if (!bill) return null;
  const subtotal = (bill.subtotalPaise || 0) / 100;
  const discountAmount = (bill.discountAmountPaise || 0) / 100;
  const total = (bill.netPayablePaise || 0) / 100;
  const mode = String(bill.paymentMode || 'Cash').toLowerCase();
  const cashPaid =
    mode === 'cash' ? total : mode === 'split' ? (bill.cashPaidPaise || 0) / 100 : 0;
  const onlinePaid =
    mode === 'online' ? total : mode === 'split' ? (bill.onlinePaidPaise || 0) / 100 : 0;
  const amountDue = (bill.remainingPaise || 0) / 100;
  const upfront = Math.max(0, total - amountDue);

  return {
    billNumber: bill.billNumber,
    date: bill.billDate ? String(bill.billDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
    savedAt: bill.createdAt || bill.billDate || new Date().toISOString(),
    customerName: bill.customerSnapshot?.name || '',
    customerPhone: bill.customerSnapshot?.phone || '',
    paymentMode: mode,
    cashPaid,
    onlinePaid,
    upfront,
    amountDue,
    dueDate: bill.dueDate ? String(bill.dueDate).slice(0, 10) : '',
    subtotal,
    discountAmount,
    discountPercent: subtotal > 0 ? (discountAmount * 100) / subtotal : 0,
    total,
    shop: shopInfo,
    lines: (bill.items || []).map((it) => {
      const qty = Number(it.quantity || 1);
      const lineTotal = (it.lineTotalPaise || 0) / 100;
      const net = qty > 0 ? lineTotal / qty : (it.unitPricePaise || it.mrpPaise || 0) / 100;
      return {
        name: it.itemName,
        size: it.size || 'Std',
        qty,
        price: (it.mrpPaise || it.unitPricePaise || 0) / 100,
        net,
      };
    }),
  };
}

/** 58 mm or 80 mm thermal receipt body. */
export function ReceiptDocument({ receipt, width = 80, shopName, className = '' }) {
  const compact = width === 58;
  const shop = { ...SHOP_INFO, ...(receipt.shop || {}), ...(shopName ? { name: shopName } : {}) };
  const mode = String(receipt.paymentMode || 'cash').toLowerCase();

  return (
    <article
      className={`paper-receipt printable-receipt mx-auto w-full ${
        compact ? 'max-w-[220px] px-3 py-4 text-[9.5px]' : 'max-w-[302px] px-4 py-5 text-[11px]'
      } ${className}`}
      style={{ '--print-width': `${width}mm` }}
      aria-label={`Receipt preview for bill ${receipt.billNumber}, ${width} mm layout`}
    >
      <header className="text-center">
        <p
          className={`font-sans font-extrabold uppercase leading-tight tracking-[0.08em] ${
            compact ? 'text-[13px]' : 'text-[16px]'
          }`}
        >
          {shop.name}
        </p>
        <p
          className={`font-sans uppercase tracking-[0.14em] opacity-60 ${
            compact ? 'text-[7px]' : 'text-[8px]'
          }`}
        >
          {shop.tagline}
        </p>
        <p className="mt-1.5 leading-snug">{shop.address}</p>
        <p className="mt-0.5">Ph: {shop.phone}</p>
        <p className="mt-0.5">GSTIN: {shop.gstin}</p>
      </header>

      <div className="my-2.5 border-t border-dashed border-black/30" />

      <dl className={`grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 ${compact ? 'text-[8.5px]' : ''}`}>
        <dt className="opacity-65">Bill</dt>
        <dd className="text-right font-bold">{receipt.billNumber}</dd>
        <dt className="opacity-65">Date</dt>
        <dd className="text-right">
          {formatDate(receipt.date)} · {formatTime(receipt.savedAt)}
        </dd>
        {receipt.customerName ? (
          <>
            <dt className="opacity-65">Customer</dt>
            <dd className="truncate text-right">{receipt.customerName}</dd>
          </>
        ) : null}
        {receipt.customerPhone ? (
          <>
            <dt className="opacity-65">Phone</dt>
            <dd className="text-right">{receipt.customerPhone}</dd>
          </>
        ) : null}
      </dl>

      <div className="my-2.5 border-t border-dashed border-black/30" />

      <table className="w-full border-collapse text-left">
        <thead>
          <tr className={`uppercase tracking-[0.06em] opacity-60 ${compact ? 'text-[7.5px]' : 'text-[8px]'}`}>
            <th className="pb-1 font-semibold">Item</th>
            <th className="pb-1 text-center font-semibold">Qty</th>
            {!compact ? <th className="pb-1 text-right font-semibold">Rate</th> : null}
            <th className="pb-1 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {receipt.lines.map((line, index) => (
            <tr key={`${line.name}-${line.size}-${index}`} className="align-top">
              <td className="py-1 pr-1.5">
                <span className="block font-semibold leading-snug">{line.name}</span>
                <span className="block text-[0.92em] opacity-65">
                  {line.size}
                  {compact ? ` × ${line.qty} @ ${formatINR(line.net, { decimals: false })}` : ''}
                </span>
              </td>
              <td className="tnum py-1 text-center">{line.qty}</td>
              {!compact ? (
                <td className="tnum py-1 text-right">{formatINR(line.price, { decimals: false })}</td>
              ) : null}
              <td className="tnum py-1 text-right font-semibold">
                {formatINR(line.net * line.qty, { decimals: false })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="my-2.5 border-t border-dashed border-black/30" />

      <dl className="space-y-1">
        <div className="flex justify-between">
          <dt className="opacity-65">Subtotal</dt>
          <dd className="tnum">{formatINR(receipt.subtotal, { decimals: false })}</dd>
        </div>
        {receipt.discountAmount > 0 ? (
          <div className="flex justify-between">
            <dt className="opacity-65">Discount ({receipt.discountPercent.toFixed(1)}%)</dt>
            <dd className="tnum">− {formatINR(receipt.discountAmount, { decimals: false })}</dd>
          </div>
        ) : null}
        <div
          className={`flex items-baseline justify-between border-t border-black/45 pt-1.5 font-bold ${
            compact ? 'text-[11.5px]' : 'text-[13.5px]'
          }`}
        >
          <dt>Grand total</dt>
          <dd className="tnum">{formatINR(receipt.total)}</dd>
        </div>
      </dl>

      <div className="my-2.5 border-t border-dashed border-black/30" />

      <dl className="space-y-1">
        <div className="flex justify-between">
          <dt className="opacity-65">Payment</dt>
          <dd className="font-semibold">{PAYMENT_LABEL[mode] || mode}</dd>
        </div>
        {paymentSummary(receipt).map((row) => (
          <div key={row.label} className="flex justify-between">
            <dt className="opacity-65">{row.label}</dt>
            <dd className={`tnum ${row.muted ? 'font-bold' : ''}`}>{formatINR(row.value)}</dd>
          </div>
        ))}
        {receipt.amountDue > 0 && receipt.dueDate ? (
          <div className="flex justify-between">
            <dt className="opacity-65">Due date</dt>
            <dd>{formatDate(receipt.dueDate)}</dd>
          </div>
        ) : null}
      </dl>

      <div className="my-2.5 border-t border-dashed border-black/30" />

      <p className="text-center text-[0.92em] leading-snug opacity-80">{shop.footerNote}</p>
    </article>
  );
}
