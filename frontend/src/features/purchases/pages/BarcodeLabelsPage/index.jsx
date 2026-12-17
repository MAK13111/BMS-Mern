import { useEffect, useState } from 'react';
import { Printer, Tags } from 'lucide-react';
import apiRequest from '../../../../shared/api/httpClient.js';
import { EmptyState } from '@/shared/components/empty-state';
import { PageHeader } from '@/shared/components/page-header';
import { cn, formatINR } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import purchasesApi from '../../api/purchasesApi.js';

/**
 * Printable Barcode Label Sheet previewer backed by live MongoDB UnitBarcode & ShopSettings (FR-08).
 */
export default function BarcodeLabelsPage() {
  const [bills, setBills] = useState([]);
  const [selectedBillId, setSelectedBillId] = useState('latest');
  const [labels, setLabels] = useState([]);
  const [shopName, setShopName] = useState('BMS Retail Store');
  const [columns, setColumns] = useState('4');
  const [showShopName, setShowShopName] = useState(true);
  const [showItemName, setShowItemName] = useState(true);
  const [showSize, setShowSize] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [filterText, setFilterText] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      purchasesApi.list({ limit: 25 }).catch(() => ({ data: { items: [] } })),
      apiRequest('/api/inventory/labels').catch(() => ({ data: [] })),
      apiRequest('/api/settings').catch(() => ({ data: null })),
    ]).then(([billsRes, labelsRes, settingsRes]) => {
      if (!active) return;
      setBills(billsRes?.data?.items || []);
      setLabels(labelsRes?.data || []);
      if (settingsRes?.data?.shopName) setShopName(settingsRes.data.shopName);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleBillChange(id) {
    setSelectedBillId(id);
    if (id === 'latest') {
      const res = await apiRequest('/api/inventory/labels').catch(() => ({ data: [] }));
      setLabels(res?.data || []);
      return;
    }
    try {
      const res = await purchasesApi.getById(id);
      const unitRows = (res?.data?.barcodes || []).map((bc) => ({
        barcode: bc.barcode,
        itemName: bc.itemName,
        size: bc.size,
        sellPricePaise: bc.sellPricePaise ?? bc.saleMrpPaise ?? 0,
      }));
      setLabels(unitRows);
    } catch {
      setLabels([]);
    }
  }

  const visibleLabels = labels.filter((lbl) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return `${lbl.barcode} ${lbl.itemName} ${lbl.size}`.toLowerCase().includes(q);
  });

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow="Purchase · Labeling"
        title="Barcode Labels"
        description="Configure printable sticker grid columns and toggle shop name, item name, size, and sale price."
        actions={
          <Button onClick={() => window.print()} disabled={visibleLabels.length === 0}>
            <Printer className="size-4" aria-hidden="true" />
            Print Label Sheet
          </Button>
        }
      />

      <section className="card-surface p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Source Purchase Bill</Label>
            <Select value={selectedBillId} onValueChange={handleBillChange}>
              <SelectTrigger>
                <SelectValue placeholder="Choose purchase bill" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="latest">Latest Available Stock Barcodes</SelectItem>
                {bills.map((bill) => (
                  <SelectItem key={bill.id || bill._id} value={bill.id || bill._id}>
                    {bill.billNumber} · {bill.partySnapshot?.name || 'Supplier'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Grid Columns</Label>
            <Select value={columns} onValueChange={setColumns}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2">2 Columns (Wide)</SelectItem>
                <SelectItem value="3">3 Columns (Standard)</SelectItem>
                <SelectItem value="4">4 Columns (A4 Sticker Sheet)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="label-filter">Filter Labels</Label>
            <Input
              id="label-filter"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Search barcode or item…"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-line pt-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-soft">
            <Switch checked={showShopName} onCheckedChange={setShowShopName} />
            Shop Name
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-soft">
            <Switch checked={showItemName} onCheckedChange={setShowItemName} />
            Item Name
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-soft">
            <Switch checked={showSize} onCheckedChange={setShowSize} />
            Size
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-soft">
            <Switch checked={showPrice} onCheckedChange={setShowPrice} />
            MRP Price
          </label>
        </div>
      </section>

      <section className="card-surface p-5 sm:p-6">
        {visibleLabels.length === 0 ? (
          <EmptyState
            icon={Tags}
            title="No barcodes found"
            description="Create a Purchase Bill first to generate printable unit barcodes."
          />
        ) : (
          <div
            className={cn(
              'grid gap-3',
              columns === '2'
                ? 'grid-cols-1 sm:grid-cols-2'
                : columns === '3'
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
            )}
          >
            {visibleLabels.map((lbl, idx) => (
              <div
                key={`${lbl.barcode}-${idx}`}
                className="paper-scope flex flex-col justify-between rounded-xl border border-dashed border-line-strong bg-[#fffefb] p-3.5 text-center"
              >
                {showShopName ? (
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink">
                    {shopName}
                  </p>
                ) : null}
                {showItemName ? (
                  <p className="mt-1 truncate text-xs font-bold text-ink">{lbl.itemName}</p>
                ) : null}
                <div className="my-2 flex flex-col items-center">
                  <div
                    className="h-7 w-full max-w-[160px] rounded bg-[repeating-linear-gradient(90deg,#13231f_0,#13231f_2px,transparent_2px,transparent_4px,#13231f_4px,transparent_7px)]"
                    aria-hidden="true"
                  />
                  <p className="mt-1 font-mono text-[11px] font-bold tracking-[0.08em] text-ink">
                    {lbl.barcode}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-1.5 text-[11px]">
                  <span className="font-semibold text-muted">
                    {showSize ? `Size ${lbl.size || 'Std'}` : ''}
                  </span>
                  <span className="tnum font-bold text-ink">
                    {showPrice ? formatINR(((lbl.sellPricePaise ?? lbl.saleMrpPaise) || 0) / 100, { decimals: false }) : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
