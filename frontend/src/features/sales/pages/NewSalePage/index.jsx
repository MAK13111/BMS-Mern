import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Eye,
  EyeOff,
  Percent,
  QrCode,
  ReceiptText,
  ScanBarcode,
  ShoppingBag,
  Smartphone,
  Trash2,
  UserRound,
  Wallet,
} from 'lucide-react';
import { BarcodeInput } from '@/shared/components/barcode-input';
import { DataTable } from '@/shared/components/data-table';
import { EmptyState } from '@/shared/components/empty-state';
import { Modal } from '@/shared/components/modal';
import { PageHeader } from '@/shared/components/page-header';
import { StatusChip } from '@/shared/components/status-chip';
import { cn, formatINR, formatNumberIN } from '@/shared/lib/utils';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Switch } from '@/shared/ui/switch';
import salesApi from '../../api/salesApi.js';
import ReceiptPreviewModal from '../../components/ReceiptPreviewModal/index.jsx';

function formatInr(paise = 0) {
  return formatINR((Number(paise) || 0) / 100);
}

function toPaise(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

const DISCOUNT_PRESETS = [0, 5, 10, 15, 20];
const PAYMENT_MODES = [
  { id: 'Cash', label: 'Cash', icon: Banknote },
  { id: 'Online', label: 'Online', icon: Smartphone },
  { id: 'Split', label: 'Split', icon: QrCode },
  { id: 'Partial', label: 'Partial', icon: Wallet },
];

/**
 * High-speed POS New Sale screen (FR-09, FR-10, FR-11).
 */
function NewSalePage({ canViewCostPrice = false }) {
  const { toast } = useToast();
  const scanInputRef = useRef(null);
  const discountPctRef = useRef(null);

  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [showCost, setShowCost] = useState(false);

  const [scanQuery, setScanQuery] = useState('');
  const [cart, setCart] = useState([]);
  const [disambiguateMatches, setDisambiguateMatches] = useState([]);

  const [discountAmountPaise, setDiscountAmountPaise] = useState(0);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [cashSplitRs, setCashSplitRs] = useState('0');
  const [onlineSplitRs, setOnlineSplitRs] = useState('0');
  const [upfrontRs, setUpfrontRs] = useState('0');
  const [dueDate, setDueDate] = useState('');

  const [saving, setSaving] = useState(false);
  const [receiptBill, setReceiptBill] = useState(null);

  const subtotalPaise = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const unitPrice =
          item.overridePricePaise !== null && item.overridePricePaise !== undefined
            ? item.overridePricePaise
            : item.mrpPaise;
        return sum + item.quantity * unitPrice;
      }, 0),
    [cart]
  );

  const clampedDiscountPaise = Math.min(subtotalPaise, Math.max(0, discountAmountPaise));
  const netPayablePaise = Math.max(0, subtotalPaise - clampedDiscountPaise);
  const discountPct =
    subtotalPaise > 0 ? Number(((clampedDiscountPaise * 100) / subtotalPaise).toFixed(2)) : 0;

  const totalUnits = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.quantity || 1), 0),
    [cart]
  );

  const totalCostPaise = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.quantity || 1) * (item.costPricePaise || 0), 0),
    [cart]
  );

  const addMatchToCart = useCallback(
    (match) => {
      setCart((prev) => {
        if (match.stockSource === 'NEW') {
          if (prev.some((i) => i.unitBarcodeId === match.unitBarcodeId)) {
            toast({ title: `Barcode ${match.barcode} is already in cart`, variant: 'warning' });
            return prev;
          }
          return [...prev, { ...match, quantity: 1, overridePricePaise: null }];
        }

        const existingIdx = prev.findIndex(
          (i) => i.stockSource === 'OLD_DATA' && i.oldDataItemId === match.oldDataItemId
        );
        if (existingIdx >= 0) {
          return prev.map((item, idx) =>
            idx === existingIdx
              ? { ...item, quantity: Math.min(match.availableQty, item.quantity + 1) }
              : item
          );
        }
        return [...prev, { ...match, quantity: 1, overridePricePaise: null }];
      });
      setScanQuery('');
      setDisambiguateMatches([]);
      scanInputRef.current?.focus();
    },
    [toast]
  );

  const handleScanLookup = async (rawQuery) => {
    const q = String(rawQuery ?? scanQuery).trim();
    if (!q) return;
    try {
      const res = await salesApi.lookupPosItem(q);
      const { mode, matches = [] } = res.data || {};
      if (matches.length === 0) {
        toast({ title: `No available item found for "${q}"`, variant: 'error' });
        return;
      }
      if (mode === 'exact' && matches.length === 1) {
        addMatchToCart(matches[0]);
      } else {
        setDisambiguateMatches(matches);
      }
    } catch (err) {
      toast({ title: err.message || 'Item lookup failed', variant: 'error' });
    }
  };

  const handleSyncDiscountPct = (pctValue) => {
    const pct = Math.min(100, Math.max(0, Number(pctValue) || 0));
    setDiscountAmountPaise(Math.round((subtotalPaise * pct) / 100));
  };

  const handleSyncDiscountRupees = (rsValue) => {
    setDiscountAmountPaise(Math.min(subtotalPaise, toPaise(rsValue)));
  };

  const handleSyncTargetFinal = (targetRsValue) => {
    const targetPaise = Math.min(subtotalPaise, toPaise(targetRsValue));
    setDiscountAmountPaise(Math.max(0, subtotalPaise - targetPaise));
  };

  const handleSaveSale = useCallback(async () => {
    if (cart.length === 0) {
      toast({ title: 'Add at least one item to the bill before saving.', variant: 'error' });
      return;
    }

    const payload = {
      billNumber: billNumber.trim(),
      billDate,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      paymentMode,
      cashPaidPaise: paymentMode === 'Split' ? toPaise(cashSplitRs) : 0,
      onlinePaidPaise: paymentMode === 'Split' ? toPaise(onlineSplitRs) : 0,
      upfrontPaidPaise: paymentMode === 'Partial' ? toPaise(upfrontRs) : netPayablePaise,
      dueDate: paymentMode === 'Partial' && dueDate ? dueDate : null,
      discountAmountPaise: clampedDiscountPaise,
      items: cart.map((item) => ({
        stockSource: item.stockSource,
        unitBarcodeId: item.unitBarcodeId,
        oldDataItemId: item.oldDataItemId,
        barcode: item.barcode,
        itemId: item.itemId,
        itemName: item.itemName,
        size: item.size,
        costPricePaise: item.costPricePaise || 0,
        mrpPaise: item.mrpPaise,
        quantity: item.quantity,
        overridePricePaise: item.overridePricePaise,
      })),
    };

    setSaving(true);
    try {
      const res = await salesApi.create(payload);
      const { bill, convertedToCash } = res.data;
      toast({
        title: convertedToCash
          ? `Saved Sale #${bill.billNumber} as Cash (full upfront payment)`
          : `Saved Sale #${bill.billNumber}`,
        variant: 'success',
      });
      setReceiptBill(bill);
      setCart([]);
      setBillNumber('');
      setDiscountAmountPaise(0);
      setCashSplitRs('0');
      setOnlineSplitRs('0');
      setUpfrontRs('0');
      setCustomerName('');
      setCustomerPhone('');
      scanInputRef.current?.focus();
    } catch (err) {
      toast({ title: err.message || 'Unable to save sale', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }, [
    cart,
    billNumber,
    billDate,
    customerName,
    customerPhone,
    paymentMode,
    cashSplitRs,
    onlineSplitRs,
    upfrontRs,
    dueDate,
    netPayablePaise,
    clampedDiscountPaise,
    toast,
  ]);

  useEffect(() => {
    scanInputRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        scanInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        setPaymentMode((prev) => {
          const idx = PAYMENT_MODES.findIndex((m) => m.id === prev);
          return PAYMENT_MODES[(idx + 1) % PAYMENT_MODES.length].id;
        });
      } else if (e.key === 'F8') {
        e.preventDefault();
        discountPctRef.current?.focus();
      } else if (e.key === 'F9') {
        e.preventDefault();
        handleSaveSale();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveSale]);

  const remainingDuePaise =
    paymentMode === 'Partial' ? Math.max(0, netPayablePaise - toPaise(upfrontRs)) : 0;

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Counter billing"
        title="New Sale"
        description="Scan item barcodes or search Old Data codes, set discounts and record payment."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canViewCostPrice ? (
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink-soft">
                {showCost ? <Eye className="size-3.5 text-brand-600" /> : <EyeOff className="size-3.5 text-muted" />}
                <span>Show cost</span>
                <Switch checked={showCost} onCheckedChange={setShowCost} aria-label="Show cost price" />
              </label>
            ) : null}
            <div className="hidden items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-[11px] font-semibold text-muted xl:flex">
              <kbd className="rounded bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink">F2</kbd> Scan
              <span className="text-line-strong">·</span>
              <kbd className="rounded bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink">F4</kbd> Mode
              <span className="text-line-strong">·</span>
              <kbd className="rounded bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink">F8</kbd> Disc
              <span className="text-line-strong">·</span>
              <kbd className="rounded bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink">F9</kbd> Save
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Left column: Scan bar + Bill Meta + Cart Table */}
        <div className="space-y-5">
          <section className="card-surface p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="pos-bill-number">Bill # (Optional)</Label>
                <Input
                  id="pos-bill-number"
                  placeholder="Auto (SB-...)"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pos-bill-date">Bill Date</Label>
                <Input
                  id="pos-bill-date"
                  type="date"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pos-customer-name">Customer Name</Label>
                <div className="relative">
                  <UserRound
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="pos-customer-name"
                    placeholder="Walk-in Customer"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pos-customer-phone">Customer Phone</Label>
                <Input
                  id="pos-customer-phone"
                  placeholder="10-digit mobile"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="pos-scan-input">Scan Barcode or Search Item [F2]</Label>
                <BarcodeInput
                  inputRef={scanInputRef}
                  value={scanQuery}
                  onChange={setScanQuery}
                  onSubmit={(val) => handleScanLookup(val)}
                  aria-label="Scan Barcode or Search Item"
                />
              </div>
              <Button
                variant="secondary"
                size="xl"
                onClick={() => handleScanLookup(scanQuery)}
                className="sm:px-6"
              >
                <ScanBarcode className="size-4" aria-hidden="true" />
                Add
              </Button>
            </div>
          </section>

          <section className="card-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="size-4 text-brand-700" aria-hidden="true" />
                <h2 className="font-display text-[15px] font-bold text-ink">
                  Bill Items ({formatNumberIN(totalUnits)})
                </h2>
              </div>
              {cart.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                >
                  Clear cart
                </button>
              ) : null}
            </div>

            {cart.length === 0 ? (
              <EmptyState
                icon={ScanBarcode}
                title="Cart is empty"
                description="Scan a barcode or enter an Old Data item code above to start billing."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-surface-subtle text-[10.5px] font-bold uppercase tracking-[0.09em] text-muted">
                      <th className="px-4 py-3">Code / BC</th>
                      <th className="px-4 py-3">Item &amp; Size</th>
                      {canViewCostPrice && showCost ? (
                        <th className="px-4 py-3 text-right">Cost</th>
                      ) : null}
                      <th className="px-4 py-3 text-right">MRP</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Price (₹)</th>
                      <th className="px-4 py-3 text-right">Subtotal</th>
                      <th className="px-4 py-3 text-right">
                        <span className="sr-only">Remove</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.map((r, idx) => {
                      const unit =
                        r.overridePricePaise !== null && r.overridePricePaise !== undefined
                          ? r.overridePricePaise
                          : r.mrpPaise;
                      return (
                        <tr
                          key={r.unitBarcodeId || `${r.oldDataItemId}-${idx}`}
                          className="border-b border-line/70 last:border-b-0 hover:bg-surface-subtle"
                        >
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-ink-soft">
                            {r.barcode || r.itemCode || '—'}
                            {r.stockSource === 'OLD_DATA' ? (
                              <StatusChip status="Old Data" size="sm" dot={false} className="ml-2" />
                            ) : null}
                          </td>
                          <td className="px-4 py-3 font-semibold text-ink">
                            {r.itemName}
                            {r.size ? ` (${r.size})` : ''}
                          </td>
                          {canViewCostPrice && showCost ? (
                            <td className="tnum px-4 py-3 text-right text-xs text-muted">
                              {formatInr(r.costPricePaise)}
                            </td>
                          ) : null}
                          <td className="tnum px-4 py-3 text-right text-xs text-muted">
                            {formatInr(r.mrpPaise)}
                          </td>
                          <td className="tnum px-4 py-3 text-right">
                            {r.stockSource === 'NEW' ? (
                              <span className="font-semibold text-ink">1</span>
                            ) : (
                              <input
                                type="number"
                                min="1"
                                max={r.availableQty}
                                value={r.quantity}
                                aria-label={`Quantity for ${r.itemName}`}
                                onChange={(e) => {
                                  const nextQty = Math.min(
                                    r.availableQty,
                                    Math.max(1, Number(e.target.value) || 1)
                                  );
                                  setCart((prev) =>
                                    prev.map((it, i) => (i === idx ? { ...it, quantity: nextQty } : it))
                                  );
                                }}
                                className="tnum h-8 w-16 rounded-lg border border-line bg-surface px-2 text-right text-xs font-semibold text-ink"
                              />
                            )}
                          </td>
                          <td className="tnum px-4 py-3 text-right">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              aria-label={`Override price for ${r.itemName}`}
                              value={(unit / 100).toFixed(2)}
                              onChange={(e) => {
                                const p = toPaise(e.target.value);
                                setCart((prev) =>
                                  prev.map((it, i) =>
                                    i === idx ? { ...it, overridePricePaise: p } : it
                                  )
                                );
                              }}
                              className="tnum h-8 w-24 rounded-lg border border-line bg-surface px-2 text-right text-xs font-semibold text-ink"
                            />
                          </td>
                          <td className="tnum px-4 py-3 text-right font-bold text-ink">
                            {formatInr(r.quantity * unit)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="iconSm"
                              variant="ghost"
                              aria-label="Remove line item"
                              onClick={() => setCart((prev) => prev.filter((_it, i) => i !== idx))}
                            >
                              <Trash2 className="size-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right column: Summary Panel + Discount + Payment */}
        <aside className="space-y-4">
          <section className="summary-panel rounded-[22px] p-5 text-white shadow-[0_24px_60px_-28px_rgba(10,35,30,0.65)] sm:p-6">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/60">
                Bill Summary
              </span>
              <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-bold text-[#ead9b9]">
                {totalUnits} {totalUnits === 1 ? 'item' : 'items'}
              </span>
            </div>

            <p className="tnum mt-3 font-display text-[36px] font-bold leading-none tracking-[-0.04em]">
              {formatInr(netPayablePaise)}
            </p>
            <p className="mt-1 text-xs text-white/60">Net payable after discount</p>

            <dl className="mt-5 space-y-2 border-t border-white/12 pt-4 text-xs">
              <div className="flex justify-between text-white/75">
                <dt>Subtotal</dt>
                <dd className="tnum font-semibold text-white">{formatInr(subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between text-white/75">
                <dt>Discount ({discountPct}%)</dt>
                <dd className="tnum font-semibold text-[#ead9b9]">
                  − {formatInr(clampedDiscountPaise)}
                </dd>
              </div>
              {canViewCostPrice && showCost ? (
                <div className="flex justify-between text-white/75">
                  <dt>Estimated Profit</dt>
                  <dd className="tnum font-semibold text-brand-200 dark:text-brand-800">
                    {formatInr(netPayablePaise - totalCostPaise)}
                  </dd>
                </div>
              ) : null}
              {paymentMode === 'Partial' ? (
                <div className="flex justify-between text-white/80">
                  <dt>Balance due (Borrow)</dt>
                  <dd className="tnum font-bold text-clay-200 dark:text-[#f4cdbd]">
                    {formatInr(remainingDuePaise)}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="card-surface space-y-4 p-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Discount [F8]</Label>
                <span className="flex items-center gap-1 text-[11px] text-muted">
                  <Percent className="size-3" /> Quick presets
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {DISCOUNT_PRESETS.map((pct) => {
                  const active = Math.abs(discountPct - pct) < 0.05;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleSyncDiscountPct(pct)}
                      className={cn(
                        'tnum h-9 rounded-xl border text-xs font-bold transition-colors',
                        active
                          ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                          : 'border-line bg-canvas/60 text-ink-soft hover:border-line-strong hover:bg-surface'
                      )}
                    >
                      {pct}%
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label htmlFor="pos-disc-pct">Discount %</Label>
                <Input
                  ref={discountPctRef}
                  id="pos-disc-pct"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={discountPct}
                  onChange={(e) => handleSyncDiscountPct(e.target.value)}
                  className="tnum"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pos-disc-rs">Discount ₹</Label>
                <Input
                  id="pos-disc-rs"
                  type="number"
                  min="0"
                  step="0.01"
                  value={(clampedDiscountPaise / 100).toFixed(2)}
                  onChange={(e) => handleSyncDiscountRupees(e.target.value)}
                  className="tnum"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="pos-target-final">Target Final Amount</Label>
              <Input
                id="pos-target-final"
                type="number"
                min="0"
                step="0.01"
                value={(netPayablePaise / 100).toFixed(2)}
                onChange={(e) => handleSyncTargetFinal(e.target.value)}
                className="tnum"
              />
            </div>

            <div>
              <Label className="mb-2 block">Payment Mode [F4]</Label>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_MODES.map((mode) => {
                  const active = paymentMode === mode.id;
                  const ModeIcon = mode.icon;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPaymentMode(mode.id)}
                      className={cn(
                        'flex h-10 items-center justify-center gap-2 rounded-xl border text-xs font-bold transition-all',
                        active
                          ? 'border-brand-600 bg-brand-50 text-brand-900 ring-1 ring-brand-600/20'
                          : 'border-line bg-surface text-ink-soft hover:bg-canvas'
                      )}
                    >
                      <ModeIcon
                        className={cn('size-3.5', active ? 'text-brand-700' : 'text-muted')}
                        aria-hidden="true"
                      />
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {paymentMode === 'Split' ? (
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-line bg-canvas/50 p-3">
                <div className="space-y-1">
                  <Label htmlFor="pos-split-cash">Cash ₹</Label>
                  <Input
                    id="pos-split-cash"
                    type="number"
                    min="0"
                    step="0.01"
                    value={cashSplitRs}
                    onChange={(e) => {
                      setCashSplitRs(e.target.value);
                      const rem = Math.max(0, netPayablePaise - toPaise(e.target.value));
                      setOnlineSplitRs((rem / 100).toFixed(2));
                    }}
                    className="tnum"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pos-split-online">Online ₹</Label>
                  <Input
                    id="pos-split-online"
                    type="number"
                    min="0"
                    step="0.01"
                    value={onlineSplitRs}
                    onChange={(e) => setOnlineSplitRs(e.target.value)}
                    className="tnum"
                  />
                </div>
              </div>
            ) : null}

            {paymentMode === 'Partial' ? (
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-amber-200/70 bg-amber-50/40 p-3">
                <div className="space-y-1">
                  <Label htmlFor="pos-upfront">Upfront Paid ₹</Label>
                  <Input
                    id="pos-upfront"
                    type="number"
                    min="0"
                    step="0.01"
                    value={upfrontRs}
                    onChange={(e) => setUpfrontRs(e.target.value)}
                    className="tnum"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pos-due-date">Due Date</Label>
                  <Input
                    id="pos-due-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            <Button size="lg" loading={saving} onClick={handleSaveSale} className="w-full">
              <ReceiptText className="size-4" aria-hidden="true" />
              Save Sale &amp; Print Receipt [F9]
            </Button>
          </section>
        </aside>
      </div>

      <Modal
        open={disambiguateMatches.length > 0}
        onOpenChange={(open) => {
          if (!open) setDisambiguateMatches([]);
        }}
        title="Select Matching Stock Item"
        className="max-w-[740px]"
      >
        <DataTable
          compact
          pagination={false}
          data={disambiguateMatches}
          rowKey={(r, idx) => r.unitBarcodeId || r.oldDataItemId || String(idx)}
          columns={[
            {
              id: 'source',
              header: 'Source',
              cell: (r) => (
                <StatusChip
                  status={r.stockSource === 'OLD_DATA' ? 'Old Data' : 'New'}
                  size="sm"
                  dot={false}
                />
              ),
            },
            {
              id: 'barcode',
              header: 'Barcode / Code',
              cell: (r) => <span className="font-mono text-xs">{r.barcode || r.itemCode}</span>,
            },
            { id: 'itemName', header: 'Item', cell: (r) => <span className="font-semibold">{r.itemName}</span> },
            { id: 'size', header: 'Size', cell: (r) => r.size || '—' },
            {
              id: 'mrpPaise',
              header: 'Sale MRP',
              align: 'right',
              cell: (r) => <span className="tnum font-semibold">{formatInr(r.mrpPaise)}</span>,
            },
            { id: 'availableQty', header: 'Available', align: 'right', cell: (r) => r.availableQty },
          ]}
          rowActions={(r) => (
            <Button size="sm" onClick={() => addMatchToCart(r)}>
              Select
            </Button>
          )}
        />
      </Modal>

      <ReceiptPreviewModal
        open={Boolean(receiptBill)}
        onClose={() => setReceiptBill(null)}
        bill={receiptBill}
        autoPrintOnSave
      />
    </div>
  );
}

export default NewSalePage;
