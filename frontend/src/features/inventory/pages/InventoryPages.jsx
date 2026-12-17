import { useCallback, useEffect, useState } from 'react';
import { BadgeIndianRupee, Boxes, Layers3, PackageCheck, Pencil } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { DataTable } from '@/shared/components/data-table';
import { KpiCard } from '@/shared/components/kpi-card';
import { Modal } from '@/shared/components/modal';
import { PageHeader } from '@/shared/components/page-header';
import { StatusChip } from '@/shared/components/status-chip';
import { formatNumberIN, formatPaiseINR } from '@/shared/lib/utils';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import inventoryApi from '../api/inventoryApi.js';

export function ItemsListPage() {
  const { isAdmin, permissions } = useAuth();
  const { toast } = useToast();
  const showCost = Boolean(permissions?.canViewPurchasePrices);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editItem, setEditItem] = useState(null);
  const [editName, setEditName] = useState('');
  const [editSize, setEditSize] = useState('');
  const [editSell, setEditSell] = useState('');
  const [editThreshold, setEditThreshold] = useState('0');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inventoryApi.listItems();
      setItems(res.data || []);
    } catch (err) {
      toast({ title: err.message || 'Failed to load items', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleThresholdChange(id, nextVal) {
    try {
      await inventoryApi.updateThreshold(id, Number(nextVal) || 0);
      setItems((prev) =>
        prev.map((it) => (it.id === id ? { ...it, minStockThreshold: Number(nextVal) || 0 } : it))
      );
      toast({ title: 'Low-stock threshold updated', variant: 'success' });
    } catch (err) {
      toast({ title: err.message || 'Could not update threshold', variant: 'error' });
    }
  }

  function openEdit(item) {
    setEditItem(item);
    setEditName(item.name || '');
    setEditSize(item.size || '');
    setEditSell(String((item.intendedSellPricePaise || 0) / 100));
    setEditThreshold(String(item.minStockThreshold || 0));
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    if (!editItem || !editName.trim() || !editSize.trim()) return;
    setSaving(true);
    try {
      await inventoryApi.updateItem(editItem.id, {
        name: editName.trim(),
        size: editSize.trim(),
        intendedSellPricePaise: Math.round((Number(editSell) || 0) * 100),
        minStockThreshold: Math.max(0, Math.floor(Number(editThreshold) || 0)),
      });
      toast({ title: `Item "${editName.trim()}" updated`, variant: 'success' });
      setEditItem(null);
      await load();
    } catch (err) {
      toast({ title: err.message || 'Could not update item', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    {
      id: 'name',
      header: 'Item',
      sortValue: (r) => r.name,
      cell: (r) => (
        <div>
          <p className="font-semibold text-ink">{r.name}</p>
          <p className="text-[11px] text-muted">{r.departmentName}</p>
        </div>
      ),
    },
    { id: 'size', header: 'Size', cell: (r) => <span className="font-mono text-xs">{r.size}</span> },
    { id: 'purchasedQty', header: 'Purchased', align: 'right', sortValue: (r) => r.purchasedQty, cell: (r) => <span className="tnum">{r.purchasedQty}</span> },
    { id: 'soldQty', header: 'Sold', align: 'right', sortValue: (r) => r.soldQty, cell: (r) => <span className="tnum">{r.soldQty}</span> },
    {
      id: 'remainingQty',
      header: 'Remaining',
      align: 'right',
      sortValue: (r) => r.remainingQty,
      cell: (r) => {
        const threshold = Math.max(0, Math.floor(Number(r.minStockThreshold) || 0));
        return (
          <span className="inline-flex items-center gap-2">
            <span className="tnum font-bold text-ink">{r.remainingQty}</span>
            <StatusChip
              status={
                r.remainingQty === 0
                  ? 'Out of Stock'
                  : threshold > 0 && r.remainingQty <= threshold
                    ? 'Low Stock'
                    : 'In Stock'
              }
            />
          </span>
        );
      },
    },
    ...(isAdmin
      ? [
          {
            id: 'minStockThreshold',
            header: 'Min Alert',
            align: 'right',
            cell: (r) => (
              <input
                type="number"
                min="0"
                defaultValue={r.minStockThreshold}
                onBlur={(e) => {
                  const val = Math.max(0, Math.floor(Number(e.target.value) || 0));
                  if (val !== r.minStockThreshold) handleThresholdChange(r.id, val);
                }}
                aria-label={`Minimum stock threshold for ${r.name}`}
                className="tnum h-8 w-16 rounded-lg border border-line bg-surface px-2 text-right text-xs font-semibold"
              />
            ),
          },
        ]
      : []),
    ...(showCost
      ? [
          {
            id: 'avgBuyRatePaise',
            header: 'Avg Buy',
            align: 'right',
            cell: (r) => <span className="tnum text-muted">{formatPaiseINR(r.avgBuyRatePaise)}</span>,
          },
        ]
      : []),
    {
      id: 'intendedSellPricePaise',
      header: 'Sale MRP',
      align: 'right',
      sortValue: (r) => r.intendedSellPricePaise,
      cell: (r) => <span className="tnum font-semibold text-ink">{formatPaiseINR(r.intendedSellPricePaise)}</span>,
    },
    ...(isAdmin
      ? [
          {
            id: 'edit',
            header: 'Actions',
            cell: (r) => (
              <Button
                size="xs"
                variant="outline"
                onClick={() => openEdit(r)}
                aria-label={`Edit item ${r.name}`}
              >
                <Pencil className="size-3" aria-hidden="true" />
                Edit
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Inventory · Catalog"
        title="All Items"
        description="Live purchased, sold, and remaining units across departments and sizes."
      />
      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          searchable
          searchPlaceholder="Search item, size or department…"
          getSearchText={(r) => `${r.name} ${r.size} ${r.departmentName}`}
          data={items}
          rowKey={(r) => r.id}
          columns={columns}
          itemLabel="items"
        />
      </section>

      <Modal
        open={Boolean(editItem)}
        onOpenChange={(next) => {
          if (!next) setEditItem(null);
        }}
        title="Edit Catalog Item"
        description={editItem ? `${editItem.departmentName || 'Department'} · historical bill snapshots stay unchanged` : ''}
        className="max-w-[460px]"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="item-edit-name">Item Name</Label>
            <Input id="item-edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="item-edit-size">Size</Label>
              <Input id="item-edit-size" value={editSize} onChange={(e) => setEditSize(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-edit-sell">Sale MRP ₹</Label>
              <Input
                id="item-edit-sell"
                type="number"
                min="0"
                step="0.01"
                value={editSell}
                onChange={(e) => setEditSell(e.target.value)}
                className="tnum"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-edit-threshold">Low-Stock Alert Threshold</Label>
            <Input
              id="item-edit-threshold"
              type="number"
              min="0"
              step="1"
              value={editThreshold}
              onChange={(e) => setEditThreshold(e.target.value)}
              className="tnum"
            />
            <p className="text-[11px] text-muted">Set 0 to disable low-stock alerts for this item.</p>
          </div>
          <Button type="submit" loading={saving} className="w-full">Save Item</Button>
        </form>
      </Modal>
    </div>
  );
}

export function StockValuationPage() {
  const { toast } = useToast();
  const { permissions } = useAuth();
  const showCost = Boolean(permissions?.canViewPurchasePrices);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    inventoryApi
      .getValuation()
      .then((res) => {
        if (active) setData(res.data || null);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load valuation', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Inventory · Costing"
        title="Stock Valuation"
        description="Live quantity on hand valued at average purchase cost and expected retail value."
      />

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Unique SKUs" value={formatNumberIN(data?.totalSkus || 0)} icon={Layers3} tone="slate" loading={loading} />
        <KpiCard title="Stock Quantity" value={`${formatNumberIN(data?.totalQty || 0)} pcs`} icon={Boxes} tone="brand" loading={loading} />
        <KpiCard
          title="Cost Valuation"
          value={showCost ? formatPaiseINR(data?.totalCostValuePaise || 0) : 'Restricted'}
          icon={BadgeIndianRupee}
          tone="sand"
          loading={loading}
        />
        <KpiCard
          title="Retail Valuation"
          value={formatPaiseINR(data?.totalRetailValuePaise || 0)}
          icon={PackageCheck}
          tone="sky"
          hint={showCost ? `Avg buy ${formatPaiseINR(data?.avgBuyRatePaise || 0)}` : 'Total MRP stock value'}
          loading={loading}
        />
      </section>

      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          searchable
          searchPlaceholder="Filter item valuation…"
          getSearchText={(r) => `${r.name} ${r.departmentName} ${r.size}`}
          data={data?.items || []}
          rowKey={(r) => r.id}
          itemLabel="items"
          columns={[
            { id: 'name', header: 'Item', cell: (r) => <span className="font-semibold text-ink">{r.name} ({r.size})</span> },
            { id: 'departmentName', header: 'Dept', cell: (r) => r.departmentName },
            { id: 'remainingQty', header: 'Qty on Hand', align: 'right', cell: (r) => <span className="tnum font-semibold">{r.remainingQty}</span> },
            ...(showCost
              ? [
                  { id: 'avgBuyRatePaise', header: 'Avg Buy Rate', align: 'right', cell: (r) => <span className="tnum">{formatPaiseINR(r.avgBuyRatePaise)}</span> },
                  { id: 'stockValuePaise', header: 'Stock Value (Cost)', align: 'right', cell: (r) => <span className="tnum font-bold text-ink">{formatPaiseINR(r.stockValuePaise)}</span> },
                ]
              : []),
            { id: 'intendedSellPricePaise', header: 'Sale MRP', align: 'right', cell: (r) => <span className="tnum">{formatPaiseINR(r.intendedSellPricePaise)}</span> },
          ]}
        />
      </section>
    </div>
  );
}

export function OldDataStockPage() {
  const { toast } = useToast();
  const { permissions } = useAuth();
  const showCost = Boolean(permissions?.canViewPurchasePrices);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    inventoryApi
      .listOldData()
      .then((res) => {
        if (active) setRows(res.data || []);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load Old Data stock', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Inventory · Legacy"
        title="Old Data Stock"
        description="Imported legacy opening stock tracked by item code without generated unit barcodes."
      />
      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          searchable
          searchPlaceholder="Search legacy code or item…"
          getSearchText={(r) => `${r.itemCode} ${r.barcode} ${r.itemName}`}
          data={rows}
          rowKey={(r) => r.id}
          itemLabel="legacy items"
          columns={[
            { id: 'itemCode', header: 'Item Code', cell: (r) => <span className="font-mono text-xs font-bold text-brand-700">{r.itemCode}</span> },
            { id: 'itemName', header: 'Item & Size', cell: (r) => <span className="font-semibold text-ink">{r.itemName}{r.size ? ` (${r.size})` : ''}</span> },
            ...(showCost
              ? [{ id: 'purchaseMrpPaise', header: 'Purchase MRP', align: 'right', cell: (r) => <span className="tnum">{formatPaiseINR(r.purchaseMrpPaise)}</span> }]
              : []),
            { id: 'saleMrpPaise', header: 'Sale MRP', align: 'right', cell: (r) => <span className="tnum font-semibold">{formatPaiseINR(r.saleMrpPaise)}</span> },
            { id: 'remainingQty', header: 'Remaining', align: 'right', cell: (r) => <span className="tnum font-bold text-ink">{r.remainingQty}</span> },
            { id: 'soldQty', header: 'Sold', align: 'right', cell: (r) => <span className="tnum">{r.soldQty}</span> },
            { id: 'returnCount', header: 'Returns', align: 'right', cell: (r) => <span className="tnum">{r.returnCount}</span> },
            { id: 'stockValuePaise', header: 'Stock Value', align: 'right', cell: (r) => <span className="tnum font-bold">{formatPaiseINR(r.stockValuePaise)}</span> },
          ]}
        />
      </section>
    </div>
  );
}
