import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  CheckCircle2,
  FileUp,
  Printer,
  Save,
  Store,
} from 'lucide-react';
import apiRequest from '../../../shared/api/httpClient.js';
import { ConfirmDialog } from '@/shared/components/confirm-dialog';
import { DataTable } from '@/shared/components/data-table';
import { PageHeader } from '@/shared/components/page-header';
import { StatusChip } from '@/shared/components/status-chip';
import { escapeHtml, printHtmlDocument } from '@/shared/lib/export';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import { Input, Textarea } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import settingsApi from '../api/settingsApi.js';

export function ShopSettingsPage() {
  const { toast } = useToast();
  const [form, setForm] = useState({
    shopName: '',
    tagline: '',
    phone: '',
    address: '',
    gstNumber: '',
    receiptFooterNote: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    settingsApi
      .getSettings()
      .then((res) => {
        if (!active || !res.data) return;
        setForm({
          shopName: res.data.shopName || '',
          tagline: res.data.tagline || '',
          phone: res.data.phone || '',
          address: res.data.address || '',
          gstNumber: res.data.gstNumber || '',
          receiptFooterNote: res.data.receiptFooterNote || '',
        });
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load shop settings', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await settingsApi.updateShop(form);
      toast({
        title: 'Shop profile saved to MongoDB',
        description: `${form.shopName} receipt header updated.`,
        variant: 'success',
      });
    } catch (err) {
      toast({ title: err.message || 'Could not save settings', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Settings · Store Profile"
        title="Shop Info"
        description="Configure shop name, phone, GSTIN, address, and footer note stored in MongoDB."
      />
      <form onSubmit={handleSave} className="card-surface max-w-3xl space-y-5 p-6">
        <div className="flex items-center gap-3 border-b border-line pb-4">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <Store className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-ink">Receipt &amp; Invoice Header</h2>
            <p className="text-xs text-muted">Appears on thermal receipts, labels, and digital bills</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="shop-name">Shop Name</Label>
            <Input
              id="shop-name"
              disabled={loading}
              value={form.shopName}
              onChange={(e) => setForm((f) => ({ ...f, shopName: e.target.value }))}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shop-tagline">Tagline</Label>
            <Input
              id="shop-tagline"
              disabled={loading}
              value={form.tagline}
              onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shop-phone">Phone Number</Label>
            <Input
              id="shop-phone"
              disabled={loading}
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shop-gstin">GSTIN</Label>
            <Input
              id="shop-gstin"
              disabled={loading}
              value={form.gstNumber}
              onChange={(e) => setForm((f) => ({ ...f, gstNumber: e.target.value }))}
              className="font-mono uppercase"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="shop-address">Full Store Address</Label>
          <Input
            id="shop-address"
            disabled={loading}
            value={form.address}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="shop-footer">Receipt Footer Note</Label>
          <Textarea
            id="shop-footer"
            disabled={loading}
            value={form.receiptFooterNote}
            onChange={(e) => setForm((f) => ({ ...f, receiptFooterNote: e.target.value }))}
          />
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={saving} disabled={loading}>
            <Save className="size-4" aria-hidden="true" />
            Save Shop Settings
          </Button>
        </div>
      </form>
    </div>
  );
}

export function PrinterSettingsPage() {
  const { toast } = useToast();
  const [connectionMethod, setConnectionMethod] = useState('usb');
  const [paperWidthMm, setPaperWidthMm] = useState('80');
  const [autoCut, setAutoCut] = useState(true);
  const [autoPrintOnSaleSave, setAutoPrintOnSaleSave] = useState(true);
  const [saving, setSaving] = useState(false);
  const [shop, setShop] = useState(null);

  useEffect(() => {
    let active = true;
    settingsApi
      .getSettings()
      .then((res) => {
        if (!active || !res.data) return;
        setShop(res.data);
        const p = res.data.printer;
        if (!p) return;
        setConnectionMethod(p.connectionMethod || 'usb');
        setPaperWidthMm(String(p.paperWidthMm === 58 ? 58 : 80));
        setAutoCut(Boolean(p.autoCut));
        setAutoPrintOnSaleSave(Boolean(p.autoPrintOnSaleSave));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function handleTestPrint() {
    const width = paperWidthMm === '58' ? 58 : 80;
    const connectionLabel = {
      usb: 'USB / Browser Print Dialog',
      network: 'Network ESC/POS (LAN)',
      bluetooth: 'Bluetooth Thermal',
    }[connectionMethod] || connectionMethod;
    const body = `
<div style="width:${width}mm;max-width:100%;border:1px dashed #9aa8a2;padding:14px 12px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;line-height:1.45;">
  <div style="text-align:center;">
    <div style="font-size:15px;font-weight:800;text-transform:uppercase;">${escapeHtml(shop?.shopName || 'BMS Shop')}</div>
    <div style="font-size:9px;letter-spacing:0.08em;text-transform:uppercase;color:#5c6b66;">${escapeHtml(shop?.tagline || '')}</div>
    <div style="margin-top:6px;">${escapeHtml(shop?.address || '')}</div>
    <div>Ph: ${escapeHtml(shop?.phone || '')}</div>
    <div>GSTIN: ${escapeHtml(shop?.gstNumber || '')}</div>
  </div>
  <div style="border-top:1px dashed #333;margin:10px 0;"></div>
  <div style="text-align:center;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">Printer Test Receipt</div>
  <div style="margin-top:8px;">
    <div>Connection: ${escapeHtml(connectionLabel)}</div>
    <div>Paper width: ${width} mm</div>
    <div>Auto-cut: ${autoCut ? 'Enabled' : 'Disabled'}</div>
    <div>Auto-print on sale save: ${autoPrintOnSaleSave ? 'Enabled' : 'Disabled'}</div>
    <div>Printed at: ${escapeHtml(new Date().toLocaleString('en-IN'))}</div>
  </div>
  <div style="border-top:1px dashed #333;margin:10px 0;"></div>
  <div style="text-align:center;">Sample item — 1 x ₹999.00 = ₹999.00</div>
  <div style="text-align:center;font-weight:700;margin-top:4px;">TOTAL ₹999.00</div>
  <div style="border-top:1px dashed #333;margin:10px 0;"></div>
  <div style="text-align:center;font-size:10px;">${escapeHtml(shop?.receiptFooterNote || 'Thank you for shopping with us!')}</div>
</div>`;
    const ok = printHtmlDocument('Printer Test Receipt', body);
    if (ok) {
      toast({ title: `Test receipt sent to ${width} mm print dialog`, variant: 'success' });
    } else {
      toast({ title: 'Allow pop-ups to open the test receipt', variant: 'warning' });
    }
  }

  async function savePrinter() {
    setSaving(true);
    try {
      await settingsApi.updatePrinter({
        connectionMethod,
        paperWidthMm: Number(paperWidthMm),
        autoCut,
        autoPrintOnSaleSave,
      });
      toast({ title: 'Printer settings saved to MongoDB', variant: 'success' });
    } catch (err) {
      toast({ title: err.message || 'Could not save printer settings', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Settings · Hardware"
        title="Receipt Printer"
        description="Configure thermal receipt paper width, connection interface, and print behavior."
      />
      <section className="card-surface max-w-2xl space-y-5 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Connection Method</Label>
            <Select value={connectionMethod} onValueChange={setConnectionMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="usb">USB / Browser Print Dialog</SelectItem>
                <SelectItem value="network">Network ESC/POS (LAN)</SelectItem>
                <SelectItem value="bluetooth">Bluetooth Thermal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Default Paper Width</Label>
            <Select value={paperWidthMm} onValueChange={setPaperWidthMm}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="80">80 mm Standard Thermal</SelectItem>
                <SelectItem value="58">58 mm Compact Thermal</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-3 border-t border-line pt-4">
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-canvas/50 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">Auto-print receipt on Sale Save</p>
              <p className="text-xs text-muted">Opens thermal print preview immediately after saving a bill</p>
            </div>
            <Switch checked={autoPrintOnSaleSave} onCheckedChange={setAutoPrintOnSaleSave} />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-canvas/50 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">Auto-cut after print</p>
              <p className="text-xs text-muted">Send ESC/POS paper cutter command when supported</p>
            </div>
            <Switch checked={autoCut} onCheckedChange={setAutoCut} />
          </label>
        </div>

        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="outline" onClick={handleTestPrint}>
            <Printer className="size-4" aria-hidden="true" />
            Test Print
          </Button>
          <Button loading={saving} onClick={savePrinter}>
            <Save className="size-4" aria-hidden="true" />
            Save Settings
          </Button>
        </div>
      </section>
    </div>
  );
}

function parseCsvText(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const rows = [];
  for (let i = 0; i < lines.length; i += 1) {
    const parts = lines[i].split(',').map((c) => c.trim());
    if (i === 0 && /code/i.test(parts[0])) continue;
    const [itemCode = '', barcode = '', itemName = '', size = '', qty = '0', buy = '0', sale = '0'] = parts;
    const errors = [];
    if (!itemCode) errors.push('itemCode required');
    if (!itemName) errors.push('itemName required');
    if (Number(qty) < 0 || !Number.isFinite(Number(qty))) errors.push('qty must be >= 0');
    rows.push({
      rowNo: rows.length + 1,
      itemCode,
      barcode: barcode || itemCode,
      itemName,
      size,
      qty: Number(qty),
      buy: Number(buy),
      sale: Number(sale),
      error: errors.join('; '),
    });
  }
  return rows;
}

export function ImportOldDataPage() {
  const { toast } = useToast();
  const [csvInput, setCsvInput] = useState(
    'itemCode,barcode,itemName,size,qty,purchaseMrp,saleMrp\nOLD-1001,OLD-1001,Heritage Cotton Shirt,L,10,650,1299'
  );
  const [rows, setRows] = useState(() =>
    parseCsvText(
      'itemCode,barcode,itemName,size,qty,purchaseMrp,saleMrp\nOLD-1001,OLD-1001,Heritage Cotton Shirt,L,10,650,1299'
    )
  );
  const [importing, setImporting] = useState(false);

  const errorCount = rows.filter((r) => Boolean(r.error)).length;

  function handleParse() {
    setRows(parseCsvText(csvInput));
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvInput(text);
    setRows(parseCsvText(text));
  }

  async function handleCommit() {
    if (errorCount > 0 || rows.length === 0) return;
    setImporting(true);
    try {
      const res = await apiRequest('/api/backup/import-old-data', {
        method: 'POST',
        body: {
          rows: rows.map((r) => ({
            itemCode: r.itemCode,
            barcode: r.barcode,
            itemName: r.itemName,
            size: r.size,
            remainingQty: r.qty,
            purchaseMrp: r.buy,
            saleMrp: r.sale,
          })),
        },
      });
      toast({
        title: `Imported ${res.data?.importedCount || rows.length} Old Data rows to MongoDB`,
        variant: 'success',
      });
      setRows([]);
      setCsvInput('');
    } catch (err) {
      toast({ title: err.message || 'Atomic import rolled back', variant: 'error' });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Admin · Data Migration"
        title="Import Old Data"
        description="Upload or paste CSV rows. Validates everything first and rolls back atomically on any error."
        actions={
          <Button
            disabled={errorCount > 0 || rows.length === 0}
            loading={importing}
            onClick={handleCommit}
          >
            <FileUp className="size-4" aria-hidden="true" />
            Import {rows.length} Valid Rows
          </Button>
        }
      />

      <section className="card-surface space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Label htmlFor="old-data-csv">CSV Data (`itemCode,barcode,itemName,size,qty,purchaseMrp,saleMrp`)</Label>
          <input type="file" accept=".csv,.txt" onChange={handleFileUpload} className="text-xs text-muted" />
        </div>
        <Textarea
          id="old-data-csv"
          value={csvInput}
          onChange={(e) => setCsvInput(e.target.value)}
          className="font-mono text-xs"
        />
        <Button variant="outline" size="sm" onClick={handleParse}>
          Validate Preview
        </Button>
      </section>

      {errorCount > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{errorCount} row failed validation. Fix the CSV before committing.</span>
        </div>
      ) : rows.length > 0 ? (
        <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>All {rows.length} rows passed client validation and are ready to send.</span>
        </div>
      ) : null}

      <section className="card-surface overflow-hidden">
        <DataTable
          pagination={false}
          data={rows}
          rowKey={(r) => String(r.rowNo)}
          columns={[
            { id: 'rowNo', header: 'Row', cell: (r) => `#${r.rowNo}` },
            { id: 'itemCode', header: 'Code', cell: (r) => <span className="font-mono text-xs font-bold">{r.itemCode}</span> },
            { id: 'barcode', header: 'Barcode', cell: (r) => <span className="font-mono text-xs">{r.barcode}</span> },
            { id: 'itemName', header: 'Item Name', cell: (r) => r.itemName },
            { id: 'size', header: 'Size', cell: (r) => r.size || '—' },
            { id: 'qty', header: 'Qty', align: 'right', cell: (r) => r.qty },
            {
              id: 'status',
              header: 'Validation',
              cell: (r) =>
                r.error ? (
                  <StatusChip status={r.error} tone="danger" />
                ) : (
                  <StatusChip status="Valid" tone="success" />
                ),
            },
          ]}
        />
      </section>
    </div>
  );
}

export function BarcodeCounterPage() {
  const { toast } = useToast();
  const [counter, setCounter] = useState({ lastSeq: 0, lastBarcode: 'BC000000', nextSeq: 1, nextBarcode: 'BC000001' });
  const [nextSeq, setNextSeq] = useState('1');
  const [confirmOverlap, setConfirmOverlap] = useState(false);

  useEffect(() => {
    settingsApi
      .getBarcodeCounter()
      .then((res) => {
        if (res.data) {
          setCounter(res.data);
          setNextSeq(String(res.data.nextSeq));
        }
      })
      .catch(() => {});
  }, []);

  const parsedNext = Math.floor(Number(nextSeq) || 0);
  const overlapsExisting = parsedNext <= counter.lastSeq;

  async function applyCounter(overlapConfirmed = false) {
    try {
      const res = await settingsApi.updateBarcodeCounter({
        nextSeq: parsedNext,
        confirmOverlap: overlapConfirmed,
      });
      if (res.data) {
        setCounter(res.data);
        setNextSeq(String(res.data.nextSeq));
      }
      setConfirmOverlap(false);
      toast({
        title: `Next barcode sequence updated to ${res.data?.nextBarcode}`,
        variant: 'success',
      });
    } catch (err) {
      if (err.code === 'BARCODE_OVERLAP_CONFIRMATION_REQUIRED') {
        setConfirmOverlap(true);
      } else {
        toast({ title: err.message || 'Could not update counter', variant: 'error' });
      }
    }
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Admin · Sequence Control"
        title="Barcode Counter"
        description="Inspect the live sequential counter stored in MongoDB and set the next starting sequence."
      />
      <section className="card-surface max-w-xl space-y-5 p-6">
        <div className="flex items-center gap-4 rounded-2xl border border-line bg-canvas/60 p-4">
          <span className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <Barcode className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              Last Generated Barcode
            </p>
            <p className="font-mono text-xl font-bold text-ink">{counter.lastBarcode}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="next-barcode-seq">Next Sequence Number</Label>
          <Input
            id="next-barcode-seq"
            type="number"
            min="1"
            value={nextSeq}
            onChange={(e) => setNextSeq(e.target.value)}
            className="tnum font-mono"
          />
          {overlapsExisting ? (
            <p className="text-xs font-medium text-amber-700">
              Warning: values at or below {counter.lastSeq} overlap previously generated barcodes.
            </p>
          ) : (
            <p className="text-xs text-muted">
              Next barcode will be{' '}
              <span className="font-mono font-bold text-ink">
                BC{String(Math.max(1, parsedNext)).padStart(6, '0')}
              </span>
            </p>
          )}
        </div>

        <Button onClick={() => (overlapsExisting ? setConfirmOverlap(true) : applyCounter(false))}>
          Update Counter
        </Button>
      </section>

      <ConfirmDialog
        open={confirmOverlap}
        onOpenChange={setConfirmOverlap}
        title="Confirm Barcode Overlap"
        description={`Setting the next counter to ${parsedNext} overlaps already issued barcodes (last used: ${counter.lastSeq}).`}
        tone="warning"
        requireAcknowledge
        acknowledgeLabel="I understand this must not collide with assigned unit barcodes."
        confirmLabel="Confirm Update"
        onConfirm={() => applyCounter(true)}
      />
    </div>
  );
}
