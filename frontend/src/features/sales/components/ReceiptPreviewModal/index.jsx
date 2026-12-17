import { Check, Copy, Download, FileText, Printer, Smartphone, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { settingsApi } from '@/features/settings';
import { Modal } from '@/shared/components/modal';
import { StatusChip } from '@/shared/components/status-chip';
import { cn, formatDate, formatINR, formatTime, initials } from '@/shared/lib/utils';
import { SHOP_INFO } from '@/shared/mock/shop';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import { normalizeBillToReceipt, paymentSummary, ReceiptDocument } from '../ReceiptDocument.jsx';

const TABS = [
  { id: '58', label: 'Thermal 58 mm', icon: Printer },
  { id: '80', label: 'Thermal 80 mm', icon: Printer },
  { id: 'digital', label: 'Digital bill', icon: Smartphone },
  { id: 'reminder', label: 'Payment reminder', icon: TriangleAlert },
];

export function DigitalBill({ receipt, reminder = false }) {
  const balance = receipt.amountDue;
  const shop = { ...SHOP_INFO, ...(receipt.shop || {}) };

  return (
    <article className="mx-auto w-full max-w-[430px] overflow-hidden rounded-[24px] border border-line bg-surface shadow-[0_24px_60px_-30px_rgba(19,35,31,0.4)]">
      <header className="summary-panel px-5 pb-5 pt-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/12 font-display text-[16px] font-extrabold ring-1 ring-white/20">
              {shop.mark || shop.name[0]}
            </span>
            <div>
              <p className="font-display text-[16px] font-bold leading-tight tracking-[-0.02em]">
                {shop.name}
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
                {shop.tagline}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold text-white/85">
            {reminder ? 'Payment reminder' : 'Digital bill'}
          </span>
        </div>
        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/55">
              {reminder ? 'Balance due' : 'Bill total'}
            </p>
            <p className="tnum mt-1 font-display text-[29px] font-bold leading-none tracking-[-0.035em]">
              {formatINR(reminder && balance > 0 ? balance : receipt.total)}
            </p>
          </div>
          <div className="text-right text-[11px] leading-relaxed text-white/65">
            <p className="font-mono font-semibold text-white/90">{receipt.billNumber}</p>
            <p>{formatDate(receipt.date)}</p>
          </div>
        </div>
      </header>

      <div className="px-5 py-4">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-canvas/60 px-3 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface text-[11px] font-extrabold text-ink-soft ring-1 ring-line">
            {initials(receipt.customerName || 'Walk-in')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold text-ink">
              {receipt.customerName || 'Walk-in customer'}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">{receipt.customerPhone || shop.phone}</p>
          </div>
          <StatusChip
            status={receipt.amountDue > 0 ? (receipt.upfront > 0 ? 'Partial' : 'Pending') : 'Paid'}
            size="sm"
          />
        </div>

        <ul className="mt-4 divide-y divide-line/80">
          {receipt.lines.map((line, index) => (
            <li
              key={`${line.name}-${line.size}-${index}`}
              className="flex items-start justify-between gap-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold leading-snug text-ink">{line.name}</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Size {line.size} · {line.qty} × {formatINR(line.net, { decimals: false })}
                </p>
              </div>
              <p className="tnum shrink-0 text-[12.5px] font-bold text-ink">
                {formatINR(line.net * line.qty, { decimals: false })}
              </p>
            </li>
          ))}
        </ul>

        <dl className="mt-2 space-y-1.5 border-t border-line pt-3 text-[12px]">
          <div className="flex justify-between text-muted">
            <dt>Subtotal</dt>
            <dd className="tnum font-semibold text-ink-soft">{formatINR(receipt.subtotal)}</dd>
          </div>
          {receipt.discountAmount > 0 ? (
            <div className="flex justify-between text-muted">
              <dt>Discount ({receipt.discountPercent.toFixed(1)}%)</dt>
              <dd className="tnum font-semibold text-brand-700">
                − {formatINR(receipt.discountAmount)}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-line pt-2 text-[14px] font-bold text-ink">
            <dt>Total</dt>
            <dd className="tnum">{formatINR(receipt.total)}</dd>
          </div>
          {paymentSummary(receipt).map((row) => (
            <div key={row.label} className="flex justify-between text-muted">
              <dt>{row.label}</dt>
              <dd className={cn('tnum font-semibold', row.muted ? 'text-clay-700' : 'text-ink-soft')}>
                {formatINR(row.value)}
              </dd>
            </div>
          ))}
          {receipt.amountDue > 0 && receipt.dueDate ? (
            <div className="flex justify-between text-muted">
              <dt>Due date</dt>
              <dd className="font-semibold text-ink-soft">{formatDate(receipt.dueDate)}</dd>
            </div>
          ) : null}
        </dl>

        {reminder ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
            <p className="text-[12px] font-bold text-amber-900">
              {balance > 0 ? 'Payment reminder for pending balance' : 'This bill is fully settled'}
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-amber-900/75">
              {balance > 0
                ? `Dear ${receipt.customerName || 'customer'}, ₹${balance.toLocaleString('en-IN')} is pending against bill ${receipt.billNumber}${receipt.dueDate ? `, due on ${formatDate(receipt.dueDate)}` : ''}.`
                : 'There is no outstanding amount on this bill. Thank you for shopping with us.'}
            </p>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" className="flex-1" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden="true" />
            Print
          </Button>
          <Button size="sm" variant="outline" className="flex-1" onClick={() => window.print()}>
            <Download className="size-4" aria-hidden="true" />
            Save PDF
          </Button>
        </div>

        <p className="mt-4 border-t border-dashed border-line pt-3 text-center text-[10.5px] leading-relaxed text-muted">
          {shop.footerNote}
          <br />
          {shop.phone} · GSTIN {shop.gstin}
        </p>
      </div>
    </article>
  );
}

/** Thermal Sale Receipt (58mm / 80mm) & Shareable Digital Bill modal (FR-11, FR-30). */
export default function ReceiptPreviewModal({
  open = false,
  onClose,
  bill = null,
  shopName,
  autoPrintOnSave = false,
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState('80');
  const [shop, setShop] = useState(null);
  const userPickedTabRef = useRef(false);
  const autoPrintedRef = useRef(false);

  // Load live Shop Info + printer preferences so receipts reflect Settings (FR-11, FR-21, FR-30).
  useEffect(() => {
    if (!open || !bill) return undefined;
    let active = true;
    settingsApi
      .getSettings()
      .then((res) => {
        if (!active || !res?.data) return;
        const d = res.data;
        setShop({
          ...SHOP_INFO,
          ...(shopName ? { name: shopName } : {}),
          ...(d.shopName && !shopName ? { name: d.shopName } : {}),
          tagline: d.tagline || SHOP_INFO.tagline,
          phone: d.phone || '',
          address: d.address || '',
          gstin: d.gstNumber || '',
          footerNote: d.receiptFooterNote || '',
          printer: d.printer || null,
        });
        if (!userPickedTabRef.current && (d.printer?.paperWidthMm === 58 || d.printer?.paperWidthMm === 80)) {
          setTab(String(d.printer.paperWidthMm));
        }
      })
      .catch(() => {
        // Fall back to bundled shop defaults when settings cannot be loaded.
      });
    return () => {
      active = false;
    };
  }, [open, bill, shopName]);

  // Respect autoPrintOnSaleSave when opened right after saving a new sale (FR-11).
  useEffect(() => {
    if (!open) {
      autoPrintedRef.current = false;
      userPickedTabRef.current = false;
      return;
    }
    if (!autoPrintOnSave || autoPrintedRef.current) return;
    if (shop?.printer?.autoPrintOnSaleSave && typeof window !== 'undefined' && typeof window.print === 'function') {
      autoPrintedRef.current = true;
      const timer = setTimeout(() => window.print(), 350);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [open, autoPrintOnSave, shop]);

  if (!open || !bill) return null;

  const displayShop = shop || { ...SHOP_INFO, ...(shopName ? { name: shopName } : {}) };
  const receipt = normalizeBillToReceipt(bill, displayShop);
  const thermalWidth = tab === '58' ? 58 : tab === '80' ? 80 : null;

  async function handleCopyShareSummary() {
    const lines = [
      `${displayShop.name} — Invoice #${receipt.billNumber}`,
      `Date: ${formatDate(receipt.date)}`,
      `Customer: ${receipt.customerName || 'Walk-in customer'}`,
      ...receipt.lines.map(
        (line) => `- ${line.name} (${line.size}) x${line.qty}: ${formatINR(line.net * line.qty)}`
      ),
      `Net Payable: ${formatINR(receipt.total)}`,
    ];
    try {
      await navigator.clipboard?.writeText(lines.join('\n'));
      toast({ title: 'Digital bill summary copied to clipboard', variant: 'success' });
    } catch {
      toast({ title: 'Unable to access clipboard in this browser', variant: 'warning' });
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next && onClose) onClose();
      }}
      title={
        <span className="flex flex-wrap items-center gap-2.5">
          Bill saved
          <StatusChip status="Receipt ready" tone="success" />
        </span>
      }
      description={`${receipt.billNumber} · ${receipt.customerName || 'Walk-in customer'} · ${formatINR(receipt.total)} · ${formatTime(receipt.savedAt)}`}
      className="max-w-[920px]"
      headerClassName="px-5 py-4 sm:px-6"
      bodyClassName="bg-canvas p-4 sm:p-6"
      footerClassName="px-5 py-4 sm:px-6"
      footer={
        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11.5px] leading-relaxed text-muted">
            Thermal 58 mm / 80 mm layouts print cleanly from your browser print dialog.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleCopyShareSummary}>
              <Copy className="size-4" aria-hidden="true" />
              Copy Share Summary
            </Button>
            <Button variant="primary" onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden="true" />
              Print Receipt
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Receipt layout"
          className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1"
        >
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-2 rounded-[9px] px-3 text-[12px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                  active
                    ? 'bg-ink text-white shadow-sm dark:bg-brand-600 dark:text-white'
                    : 'text-muted hover:bg-canvas hover:text-ink'
                )}
                onClick={() => {
                  userPickedTabRef.current = true;
                  setTab(item.id);
                }}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
        {thermalWidth ? (
          <p className="text-[11px] font-medium text-muted">
            Paper width <span className="font-bold text-ink-soft">{thermalWidth} mm</span>
          </p>
        ) : null}
      </div>

      {tab === '58' || tab === '80' ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-canvas px-3 py-6 sm:py-8">
          <ReceiptDocument
            receipt={receipt}
            width={thermalWidth ?? 80}
            shopName={displayShop.name}
            className="receipt-paper-shadow"
          />
        </div>
      ) : (
        <div className="mt-4">
          <DigitalBill receipt={receipt} reminder={tab === 'reminder'} />
        </div>
      )}

      {receipt.paymentMode === 'partial' && receipt.amountDue > 0 ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[9px] bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <Check className="size-3.5" aria-hidden="true" />
          </span>
          <p className="text-[12px] leading-relaxed text-muted">
            <span className="font-bold text-ink">Saved as a Borrow bill.</span>{' '}
            {formatINR(receipt.amountDue)} is due{' '}
            {receipt.dueDate ? `on ${formatDate(receipt.dueDate)}` : 'later'} and appears under
            Sales → Borrow (Receivables).
          </p>
        </div>
      ) : null}

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-sand-200/80 bg-sand-50 px-4 py-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[9px] bg-surface text-sand-700 ring-1 ring-sand-200/80">
          <FileText className="size-3.5" aria-hidden="true" />
        </span>
        <p className="text-[12px] leading-relaxed text-sand-800/90">
          Tip: choose <span className="font-bold">Thermal 58 mm</span> or{' '}
          <span className="font-bold">Thermal 80 mm</span> and press{' '}
          <span className="font-bold">Print Receipt</span> to print only the paper layout.
        </p>
      </div>
    </Modal>
  );
}
