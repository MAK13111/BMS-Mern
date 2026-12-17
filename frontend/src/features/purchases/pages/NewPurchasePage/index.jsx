import { useCallback, useEffect, useMemo, useState } from 'react';
import { Info, Layers, Percent, Plus, Shirt, Trash2 } from 'lucide-react';
import { PageHeader } from '@/shared/components/page-header';
import { Modal as VastraaModal } from '@/shared/components/modal';
import { cn } from '@/shared/lib/utils';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { partiesApi } from '../../../parties/index.js';
import purchasesApi from '../../api/purchasesApi.js';
import BarcodeLabelSheetModal from '../../components/BarcodeLabelSheetModal/index.jsx';
import { formatInrFromPaise } from '../../utils/barcodeSvg.js';

const MAX_QTY = 5000;
const MAX_PURCHASE_LINES = 200;

let keySeed = 0;
function createKey(prefix) {
  keySeed += 1;
  return `${prefix}-${Date.now()}-${keySeed}`;
}

function createSizeLine() {
  return { key: createKey('size'), size: '', quantity: '1' };
}

function createEmptyItem() {
  return {
    key: createKey('item'),
    itemName: '',
    departmentId: '',
    buyRateRs: '',
    sellPriceRs: '',
    sizes: [createSizeLine()],
  };
}

function toPaise(rupeesStr) {
  const num = Number(rupeesStr);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

function isValidMoney(rupeesStr) {
  if (String(rupeesStr ?? '').trim() === '') return false;
  const num = Number(rupeesStr);
  return Number.isFinite(num) && num >= 0;
}

const PAYMENT_MODES = [
  { id: 'Cash', label: 'Cash' },
  { id: 'Credited', label: 'Credit' },
];

const GST_FIELDS = [
  { key: 'cgst', id: 'np-cgst', label: 'CGST %' },
  { key: 'sgst', id: 'np-sgst', label: 'SGST %' },
  { key: 'igst', id: 'np-igst', label: 'IGST %' },
];

/**
 * New Purchase screen (FR-04, FR-05, DESIGN.md 6.5).
 * Each item can hold several size + quantity lines (e.g. Shirt: 12 x 20, 32 x 10),
 * flattened into one items[] payload line per size so every unit gets its own barcode.
 */
function NewPurchasePage() {
  const { notify } = useToast();
  const [parties, setParties] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [lookupsLoading, setLookupsLoading] = useState(true);
  const [lookupsError, setLookupsError] = useState('');

  const [paymentType, setPaymentType] = useState('Cash');
  const [partyId, setPartyId] = useState('');
  const [billDate, setBillDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [upfrontPaidRs, setUpfrontPaidRs] = useState('0');
  const [dueDate, setDueDate] = useState('');

  const [cgstPct, setCgstPct] = useState('0');
  const [sgstPct, setSgstPct] = useState('0');
  const [igstPct, setIgstPct] = useState('0');
  const [supplierDiscountPct, setSupplierDiscountPct] = useState('0');
  const [rows, setRows] = useState(() => [createEmptyItem()]);

  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [barcodeModal, setBarcodeModal] = useState({ open: false, billNumber: '', barcodes: [] });

  const [quickPartyOpen, setQuickPartyOpen] = useState(false);
  const [quickPartyName, setQuickPartyName] = useState('');
  const [quickPartyPhone, setQuickPartyPhone] = useState('');
  const [quickPartySaving, setQuickPartySaving] = useState(false);

  const loadLookups = useCallback(async () => {
    setLookupsLoading(true);
    setLookupsError('');
    try {
      const [pRes, dRes] = await Promise.all([
        partiesApi.listParties(),
        partiesApi.listDepartments(),
      ]);
      setParties(pRes?.data || []);
      setDepartments(dRes?.data || []);
    } catch (err) {
      const message = err?.message || 'Could not load parties and departments.';
      setLookupsError(message);
      notify({ message, variant: 'error' });
    } finally {
      setLookupsLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  const totals = useMemo(() => {
    const rowStats = new Map();
    let subtotalPaise = 0;
    let mrpValuePaise = 0;
    let totalUnits = 0;
    let totalLines = 0;

    for (const item of rows) {
      let units = 0;
      for (const line of item.sizes) {
        const qty = Math.max(0, Math.floor(Number(line.quantity) || 0));
        units += qty;
      }
      const itemSubtotal = units * toPaise(item.buyRateRs);
      const itemMrp = units * toPaise(item.sellPriceRs);
      rowStats.set(item.key, { units, subtotalPaise: itemSubtotal });
      subtotalPaise += itemSubtotal;
      mrpValuePaise += itemMrp;
      totalUnits += units;
      totalLines += item.sizes.length;
    }

    const discBps = Math.round((Number(supplierDiscountPct) || 0) * 100);
    const discountAmountPaise = Math.round((subtotalPaise * discBps) / 10000);
    const taxablePaise = Math.max(0, subtotalPaise - discountAmountPaise);
    const cgst = Number(cgstPct) || 0;
    const sgst = Number(sgstPct) || 0;
    const igst = Number(igstPct) || 0;
    const taxPct = cgst + sgst + igst;
    const taxBps =
      Math.round(cgst * 100) + Math.round(sgst * 100) + Math.round(igst * 100);
    const taxAmountPaise = Math.round((taxablePaise * taxBps) / 10000);
    const netPayablePaise = taxablePaise + taxAmountPaise;

    return {
      rowStats,
      subtotalPaise,
      mrpValuePaise,
      discountAmountPaise,
      taxAmountPaise,
      netPayablePaise,
      totalUnits,
      totalLines,
      taxPct: Number(taxPct.toFixed(2)),
    };
  }, [rows, supplierDiscountPct, cgstPct, sgstPct, igstPct]);

  const upfrontPaidPaise = toPaise(upfrontPaidRs);
  const willAutoConvertToCash =
    paymentType === 'Credited' &&
    totals.netPayablePaise > 0 &&
    upfrontPaidPaise === totals.netPayablePaise;

  const gstValues = { cgst: cgstPct, sgst: sgstPct, igst: igstPct };
  const gstSetters = { cgst: setCgstPct, sgst: setSgstPct, igst: setIgstPct };

  const updateItem = (itemKey, field, value) => {
    setRows((prev) =>
      prev.map((item) => (item.key === itemKey ? { ...item, [field]: value } : item))
    );
  };

  const addItem = () => {
    setFormError('');
    setRows((prev) => [...prev, createEmptyItem()]);
  };

  const removeItem = (itemKey) => {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((item) => item.key !== itemKey)));
  };

  const addSizeLine = (itemKey) => {
    setFormError('');
    setRows((prev) =>
      prev.map((item) =>
        item.key === itemKey ? { ...item, sizes: [...item.sizes, createSizeLine()] } : item
      )
    );
  };

  const updateSizeLine = (itemKey, lineKey, field, value) => {
    setRows((prev) =>
      prev.map((item) => {
        if (item.key !== itemKey) return item;
        return {
          ...item,
          sizes: item.sizes.map((line) =>
            line.key === lineKey ? { ...line, [field]: value } : line
          ),
        };
      })
    );
  };

  const removeSizeLine = (itemKey, lineKey) => {
    setRows((prev) =>
      prev.map((item) => {
        if (item.key !== itemKey || item.sizes.length <= 1) return item;
        return { ...item, sizes: item.sizes.filter((line) => line.key !== lineKey) };
      })
    );
  };

  const closeQuickParty = () => {
    if (quickPartySaving) return;
    setQuickPartyOpen(false);
  };

  const handleQuickAddParty = async (e) => {
    e.preventDefault();
    if (!quickPartyName.trim()) return;
    setQuickPartySaving(true);
    try {
      const res = await partiesApi.createParty({
        name: quickPartyName.trim(),
        phone: quickPartyPhone.trim(),
      });
      setParties((prev) => [...prev, res.data]);
      setPartyId(res.data.id);
      setQuickPartyOpen(false);
      setQuickPartyName('');
      setQuickPartyPhone('');
      notify({ message: `Added Party "${res.data.name}"`, variant: 'success' });
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setQuickPartySaving(false);
    }
  };

  const showError = (message) => {
    setFormError(message);
    notify({ message, variant: 'error' });
  };

  const validateAndBuildPayload = () => {
    if (!partyId) return { error: 'Select a supplier Party before saving.' };
    if (!billDate) return { error: 'Choose a bill date before saving.' };

    let totalLines = 0;
    const items = [];

    for (let idx = 0; idx < rows.length; idx += 1) {
      const item = rows[idx];
      const label = `item ${idx + 1}`;
      const itemName = item.itemName.trim();
      if (!itemName) return { error: `Enter an item name for ${label}.` };
      if (!item.departmentId) return { error: `Choose a department for ${label}.` };
      if (!isValidMoney(item.buyRateRs)) {
        return { error: `Enter a buy rate of 0 or more for ${label}.` };
      }
      if (!isValidMoney(item.sellPriceRs)) {
        return { error: `Enter a sell price (MRP) of 0 or more for ${label}.` };
      }

      const seenSizes = new Map();
      for (let sIdx = 0; sIdx < item.sizes.length; sIdx += 1) {
        const line = item.sizes[sIdx];
        const size = line.size.trim();
        if (!size) {
          return { error: `Enter a size for every size row on ${label}.` };
        }
        const sizeKey = size.toLowerCase();
        if (seenSizes.has(sizeKey)) {
          return { error: `Size "${size}" is listed more than once on ${label}.` };
        }
        seenSizes.set(sizeKey, true);

        const quantity = Number(line.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
          return {
            error: `Quantity for size "${size}" on ${label} must be a whole number between 1 and ${MAX_QTY}.`,
          };
        }

        totalLines += 1;
        if (totalLines > MAX_PURCHASE_LINES) {
          return {
            error: `A purchase can have at most ${MAX_PURCHASE_LINES} size lines.`,
          };
        }

        items.push({
          itemName,
          departmentId: item.departmentId,
          size,
          quantity,
          buyRatePaise: toPaise(item.buyRateRs),
          intendedSellPricePaise: toPaise(item.sellPriceRs),
        });
      }
    }

    return { items };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = validateAndBuildPayload();
    if (result.error) {
      showError(result.error);
      return;
    }

    setFormError('');
    setSaving(true);
    try {
      const res = await purchasesApi.create({
        partyId,
        billDate,
        invoiceNumber,
        paymentType,
        upfrontPaidPaise: paymentType === 'Credited' ? upfrontPaidPaise : totals.netPayablePaise,
        dueDate: paymentType === 'Credited' && dueDate ? dueDate : null,
        cgstPct: Number(cgstPct) || 0,
        sgstPct: Number(sgstPct) || 0,
        igstPct: Number(igstPct) || 0,
        supplierDiscountPct: Number(supplierDiscountPct) || 0,
        items: result.items,
      });

      const { bill, barcodes, convertedToCash } = res.data;
      notify({
        message: convertedToCash
          ? `Saved as Cash Purchase #${bill.billNumber} (full upfront payment auto-converted)`
          : `Saved Purchase #${bill.billNumber} and generated ${barcodes.length} barcodes`,
        variant: 'success',
      });

      setBarcodeModal({ open: true, billNumber: bill.billNumber, barcodes });
      setRows([createEmptyItem()]);
      setInvoiceNumber('');
      setUpfrontPaidRs('0');
    } catch (err) {
      showError(err.message || 'Could not save the purchase. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <form className="page-enter space-y-5" onSubmit={handleSubmit} noValidate>
        <PageHeader
          eyebrow="Purchase · Supplier intake"
          title="New Purchase"
          description="Record supplier purchases, add every size and quantity per item, and generate unique sequential unit barcodes."
          actions={
            <div className="hidden items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-[11px] font-semibold text-muted lg:flex">
              <Info className="size-3.5 text-brand-700" aria-hidden="true" />
              Supplier discount never changes the retail MRP.
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <section className="card-surface p-4 sm:p-5" aria-label="Purchase details">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="np-party">
                      Party (Supplier){' '}
                      <span className="text-red-600 dark:text-red-400" aria-hidden="true">
                        *
                      </span>
                    </Label>
                    <button
                      type="button"
                      onClick={() => setQuickPartyOpen(true)}
                      className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-bold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40"
                    >
                      <Plus className="size-3" aria-hidden="true" />
                      Quick Add Party
                    </button>
                  </div>
                  <Select
                    value={partyId}
                    onValueChange={(value) => {
                      setPartyId(value);
                      setFormError('');
                    }}
                    disabled={lookupsLoading}
                  >
                    <SelectTrigger
                      id="np-party"
                      aria-label="Party (Supplier)"
                      aria-required="true"
                      aria-busy={lookupsLoading || undefined}
                    >
                      <SelectValue
                        placeholder={
                          lookupsLoading
                            ? 'Loading parties…'
                            : parties.length === 0
                              ? 'No parties yet — quick add one'
                              : 'Select supplier party'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {parties.length === 0 ? (
                        <div className="px-2.5 py-2.5 text-xs text-muted">
                          No supplier parties yet. Use Quick Add Party.
                        </div>
                      ) : (
                        parties.map((party) => (
                          <SelectItem key={party.id} value={party.id}>
                            {party.name}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="np-bill-date">Bill Date</Label>
                  <Input
                    id="np-bill-date"
                    type="date"
                    aria-required="true"
                    value={billDate}
                    onChange={(e) => setBillDate(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="np-invoice">Supplier Invoice #</Label>
                  <Input
                    id="np-invoice"
                    placeholder="Optional"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                  />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <div>
                  <Label className="mb-1.5 block">Payment Mode</Label>
                  <div
                    role="radiogroup"
                    aria-label="Payment Mode"
                    className="grid h-11 max-w-[280px] grid-cols-2 gap-1 rounded-xl border border-line bg-surface-subtle p-1"
                  >
                    {PAYMENT_MODES.map((mode) => {
                      const active = paymentType === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setPaymentType(mode.id)}
                          className={cn(
                            'rounded-[9px] text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                            active
                              ? 'bg-brand-600 text-white shadow-[0_8px_16px_-10px_rgba(15,122,104,0.9)]'
                              : 'text-muted hover:bg-surface hover:text-ink'
                          )}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {paymentType === 'Credited' ? (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="np-upfront">Upfront Paid</Label>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                          ₹
                        </span>
                        <Input
                          id="np-upfront"
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          className="tnum pl-7"
                          value={upfrontPaidRs}
                          onChange={(e) => setUpfrontPaidRs(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="np-due-date">Due Date</Label>
                      <Input
                        id="np-due-date"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                      />
                    </div>
                  </>
                ) : (
                  <p className="hidden text-[11.5px] font-medium leading-relaxed text-muted sm:col-span-2 sm:flex sm:items-center lg:col-span-2">
                    <Info className="mr-1.5 size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                    Full amount is recorded as paid at purchase time.
                  </p>
                )}
              </div>

              {lookupsError ? (
                <div
                  role="alert"
                  className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-400"
                >
                  <span>{lookupsError}</span>
                  <Button type="button" variant="outline" size="xs" onClick={loadLookups}>
                    Retry
                  </Button>
                </div>
              ) : null}
            </section>

            <section className="card-surface overflow-hidden" aria-label="Items and sizes">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                    <Shirt className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-display text-[15px] font-bold text-ink">Items &amp; Sizes</h2>
                    <p className="tnum text-[11px] font-medium text-muted">
                      {rows.length} {rows.length === 1 ? 'item' : 'items'} · {totals.totalLines}{' '}
                      {totals.totalLines === 1 ? 'size line' : 'size lines'} · {totals.totalUnits}{' '}
                      {totals.totalUnits === 1 ? 'unit' : 'units'}
                    </p>
                  </div>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={addItem}>
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add Item
                </Button>
              </div>

              <div className="space-y-3 p-4 sm:p-5">
                {rows.map((item, idx) => {
                  const stats = totals.rowStats.get(item.key) || { units: 0, subtotalPaise: 0 };
                  const itemLabel = `item ${idx + 1}`;
                  return (
                    <article key={item.key} className="rounded-2xl border border-line bg-surface p-3.5 sm:p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-[11px] font-extrabold text-brand-700 ring-1 ring-brand-100">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-bold text-ink">
                              {item.itemName.trim() || `Item ${idx + 1}`}
                            </p>
                            <p className="tnum text-[11px] font-medium text-muted">
                              {stats.units} {stats.units === 1 ? 'unit' : 'units'} ·{' '}
                              {formatInrFromPaise(stats.subtotalPaise)}
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="iconSm"
                          disabled={rows.length <= 1}
                          aria-label={`Remove item ${idx + 1}`}
                          title={
                            rows.length <= 1 ? 'At least one item is required' : `Remove item ${idx + 1}`
                          }
                          onClick={() => removeItem(item.key)}
                        >
                          <Trash2
                            className="size-3.5 text-red-600 dark:text-red-400"
                            aria-hidden="true"
                          />
                        </Button>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.15fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]">
                        <div className="space-y-1.5 sm:col-span-2 xl:col-span-1">
                          <Label htmlFor={`np-name-${item.key}`}>Item Name</Label>
                          <Input
                            id={`np-name-${item.key}`}
                            placeholder="e.g. Cotton Shirt"
                            aria-required="true"
                            value={item.itemName}
                            onChange={(e) => updateItem(item.key, 'itemName', e.target.value)}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor={`np-dept-${item.key}`}>Department</Label>
                          <Select
                            value={item.departmentId}
                            onValueChange={(value) => updateItem(item.key, 'departmentId', value)}
                            disabled={lookupsLoading}
                          >
                            <SelectTrigger
                              id={`np-dept-${item.key}`}
                              aria-label={`Department for ${itemLabel}`}
                              aria-required="true"
                            >
                              <SelectValue
                                placeholder={
                                  lookupsLoading
                                    ? 'Loading…'
                                    : departments.length === 0
                                      ? 'No departments yet'
                                      : 'Select department'
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {departments.length === 0 ? (
                                <div className="px-2.5 py-2.5 text-xs text-muted">
                                  No departments yet. Add departments under Department settings.
                                </div>
                              ) : (
                                departments.map((department) => (
                                  <SelectItem key={department.id} value={department.id}>
                                    {department.name}
                                  </SelectItem>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor={`np-buy-${item.key}`}>Buy Rate</Label>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                              ₹
                            </span>
                            <Input
                              id={`np-buy-${item.key}`}
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              placeholder="0.00"
                              className="tnum pl-7"
                              aria-required="true"
                              value={item.buyRateRs}
                              onChange={(e) => updateItem(item.key, 'buyRateRs', e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor={`np-sell-${item.key}`}>Sell Price (MRP)</Label>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                              ₹
                            </span>
                            <Input
                              id={`np-sell-${item.key}`}
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              placeholder="0.00"
                              className="tnum pl-7"
                              aria-required="true"
                              value={item.sellPriceRs}
                              onChange={(e) => updateItem(item.key, 'sellPriceRs', e.target.value)}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 rounded-xl border border-line bg-surface-subtle p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-muted">
                            <Layers className="size-3.5 text-brand-700" aria-hidden="true" />
                            Sizes &amp; quantities
                          </p>
                          <p className="tnum text-[11px] font-semibold text-ink-soft">
                            {stats.units} {stats.units === 1 ? 'unit' : 'units'} in this item
                          </p>
                        </div>

                        <div className="mt-2.5 space-y-2">
                          {item.sizes.map((line, sIdx) => (
                            <div
                              key={line.key}
                              className="grid grid-cols-[minmax(0,1fr)_104px_44px] items-end gap-2"
                            >
                              <div className="space-y-1">
                                {sIdx === 0 ? (
                                  <Label
                                    htmlFor={`np-size-${line.key}`}
                                    className="text-[11px] text-muted"
                                  >
                                    Size
                                  </Label>
                                ) : null}
                                <Input
                                  id={`np-size-${line.key}`}
                                  aria-label={`Size for ${itemLabel}, row ${sIdx + 1}`}
                                  aria-required="true"
                                  placeholder="e.g. 12, 32, M"
                                  value={line.size}
                                  onChange={(e) =>
                                    updateSizeLine(item.key, line.key, 'size', e.target.value)
                                  }
                                />
                              </div>
                              <div className="space-y-1">
                                {sIdx === 0 ? (
                                  <Label
                                    htmlFor={`np-qty-${line.key}`}
                                    className="text-[11px] text-muted"
                                  >
                                    Quantity
                                  </Label>
                                ) : null}
                                <Input
                                  id={`np-qty-${line.key}`}
                                  aria-label={`Quantity for ${itemLabel}, row ${sIdx + 1}`}
                                  aria-required="true"
                                  type="number"
                                  min="1"
                                  max={MAX_QTY}
                                  step="1"
                                  inputMode="numeric"
                                  className="tnum"
                                  value={line.quantity}
                                  onChange={(e) =>
                                    updateSizeLine(item.key, line.key, 'quantity', e.target.value)
                                  }
                                />
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="iconLg"
                                disabled={item.sizes.length <= 1}
                                aria-label={`Remove size row ${sIdx + 1} from ${itemLabel}`}
                                title={
                                  item.sizes.length <= 1
                                    ? 'Each item needs at least one size'
                                    : 'Remove size row'
                                }
                                onClick={() => removeSizeLine(item.key, line.key)}
                              >
                                <Trash2
                                  className="size-3.5 text-red-600 dark:text-red-400"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          ))}
                        </div>

                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="mt-3"
                          onClick={() => addSizeLine(item.key)}
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                          Add Size / Qty
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-[88px] xl:self-start">
            <section
              className="summary-panel rounded-[22px] p-5 text-white shadow-[0_24px_60px_-28px_rgba(10,35,30,0.65)] sm:p-6"
              aria-label="Purchase summary"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/60">
                  Purchase Summary
                </span>
                <span className="tnum rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-bold text-[#ead9b9]">
                  {totals.totalUnits} {totals.totalUnits === 1 ? 'unit' : 'units'}
                </span>
              </div>

              <p className="tnum mt-3 font-display text-[34px] font-bold leading-none tracking-[-0.04em]">
                {formatInrFromPaise(totals.netPayablePaise)}
              </p>
              <p className="mt-1.5 text-xs text-white/60">
                Net payable after supplier discount &amp; tax
              </p>

              <dl className="mt-5 space-y-2 border-t border-white/12 pt-4 text-xs">
                <div className="flex items-center justify-between text-white/75">
                  <dt>Subtotal</dt>
                  <dd className="tnum font-semibold text-white">
                    {formatInrFromPaise(totals.subtotalPaise)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-white/75">
                  <dt>Discount ({Number(supplierDiscountPct) || 0}%)</dt>
                  <dd className="tnum font-semibold text-[#ead9b9]">
                    − {formatInrFromPaise(totals.discountAmountPaise)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-white/75">
                  <dt>Tax ({totals.taxPct}%)</dt>
                  <dd className="tnum font-semibold text-white">
                    {formatInrFromPaise(totals.taxAmountPaise)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-white/75">
                  <dt>Retail value (MRP)</dt>
                  <dd className="tnum font-semibold text-brand-200 dark:text-brand-800">
                    {formatInrFromPaise(totals.mrpValuePaise)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-white/75">
                  <dt>Total units</dt>
                  <dd className="tnum font-semibold text-white">{totals.totalUnits}</dd>
                </div>
              </dl>

              {willAutoConvertToCash ? (
                <p
                  role="status"
                  className="mt-4 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11.5px] font-medium leading-relaxed text-white/85"
                >
                  Paying full {formatInrFromPaise(totals.netPayablePaise)} upfront automatically
                  records this bill as Cash.
                </p>
              ) : null}
            </section>

            <section className="card-surface space-y-4 p-4 sm:p-5" aria-label="Tax and discount">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <Percent className="size-3.5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-[14px] font-bold text-ink">Tax &amp; Discount</h2>
                  <p className="text-[11px] text-muted">GST split and supplier discount on cost.</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {GST_FIELDS.map((field) => {
                  const setter = gstSetters[field.key];
                  return (
                    <div key={field.key} className="space-y-1.5">
                      <Label htmlFor={field.id}>{field.label}</Label>
                      <div className="relative">
                        <Input
                          id={field.id}
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          inputMode="decimal"
                          className="tnum pr-7"
                          value={gstValues[field.key]}
                          onChange={(e) => setter(e.target.value)}
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted">
                          %
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="np-supplier-discount">Supplier Discount %</Label>
                <div className="relative">
                  <Input
                    id="np-supplier-discount"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    inputMode="decimal"
                    className="tnum pr-8"
                    value={supplierDiscountPct}
                    onChange={(e) => setSupplierDiscountPct(e.target.value)}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
                    %
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-muted">
                  Reduces purchase cost only; the intended retail sell price (MRP) stays unchanged.
                </p>
              </div>

              {formError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-red-700 dark:text-red-400"
                >
                  {formError}
                </p>
              ) : null}

              <Button type="submit" size="lg" loading={saving} className="w-full">
                {saving ? 'Saving purchase…' : 'Save & Generate Barcodes'}
              </Button>
            </section>
          </aside>
        </div>
      </form>

      <VastraaModal
        open={quickPartyOpen}
        onOpenChange={(next) => {
          if (!next) closeQuickParty();
        }}
        onClose={closeQuickParty}
        busy={quickPartySaving}
        title="Quick Add Party"
        description="Create a supplier Party without leaving this purchase."
        className="max-w-md"
        footer={
          <>
            <Button type="button" variant="outline" onClick={closeQuickParty}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="quick-party-form"
              variant="primary"
              loading={quickPartySaving}
            >
              Add Party
            </Button>
          </>
        }
      >
        <form id="quick-party-form" className="space-y-3" onSubmit={handleQuickAddParty}>
          <div className="space-y-1.5">
            <Label htmlFor="quick-party-name">Party Name</Label>
            <Input
              id="quick-party-name"
              placeholder="e.g. Apex Textiles"
              aria-required="true"
              value={quickPartyName}
              onChange={(e) => setQuickPartyName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quick-party-phone">Phone (optional)</Label>
            <Input
              id="quick-party-phone"
              inputMode="numeric"
              placeholder="10-digit mobile"
              value={quickPartyPhone}
              onChange={(e) => setQuickPartyPhone(e.target.value)}
            />
          </div>
        </form>
      </VastraaModal>

      <BarcodeLabelSheetModal
        open={barcodeModal.open}
        onClose={() => setBarcodeModal({ open: false, billNumber: '', barcodes: [] })}
        billNumber={barcodeModal.billNumber}
        barcodes={barcodeModal.barcodes}
      />
    </>
  );
}

export default NewPurchasePage;
