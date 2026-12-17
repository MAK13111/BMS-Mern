import { useCallback, useEffect, useState } from 'react';
import { Barcode, Plus, Search, Trash2 } from 'lucide-react';
import { Button, DateRangePicker, Input, Table, useToast } from '../../../../shared/index.js';
import { salesApi } from '../../../sales/index.js';
import returnsApi from '../../api/returnsApi.js';
import '../PurchaseReturnPage/PurchaseReturnPage.css';

function formatInr(paise = 0) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Sales Return page (FR-14, DESIGN.md 6.4):
 * Segmented mode toggle (Bill Lookup vs Barcode Scan) + Sales Return Bills history.
 */
function SalesReturnPage({ forcedTab = null, hideTabs = false }) {
  const { notify } = useToast();
  const [internalTab, setInternalTab] = useState('record');
  const tab = forcedTab || internalTab;
  const setTab = (next) => {
    if (!forcedTab) setInternalTab(next);
  };
  const [mode, setMode] = useState('bill');

  const [returnDate, setReturnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');

  const [billSearch, setBillSearch] = useState('');
  const [selectedBill, setSelectedBill] = useState(null);
  const [billReturnQtys, setBillReturnQtys] = useState({});

  const [barcodeInput, setBarcodeInput] = useState('');
  const [scannedUnits, setScannedUnits] = useState([]);
  const [saving, setSaving] = useState(false);

  const [history, setHistory] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [historySearch, setHistorySearch] = useState('');
  const [period, setPeriod] = useState({ preset: 'all_time', startDate: '', endDate: '' });
  const [loadingList, setLoadingList] = useState(false);

  const loadHistory = useCallback(async () => {
    if (tab !== 'history') return;
    setLoadingList(true);
    try {
      const res = await returnsApi.listSalesReturns({
        search: historySearch.trim(),
        startDate: period.preset === 'custom' ? period.startDate : '',
        endDate: period.preset === 'custom' ? period.endDate : '',
        page,
        limit,
      });
      setHistory(res.data?.items || []);
      setTotal(res.data?.pagination?.total || 0);
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setLoadingList(false);
    }
  }, [tab, historySearch, period, page, limit, notify]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleLookupBill = async () => {
    const q = billSearch.trim();
    if (!q) return;
    try {
      const res = await salesApi.list({ search: q, limit: 1 });
      const found = res.data?.items?.[0];
      if (!found) {
        notify({ message: `No sale bill found matching "${q}"`, variant: 'error' });
        return;
      }
      setSelectedBill(found);
      setBillReturnQtys({});
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    }
  };

  const handleAddBarcode = async () => {
    const code = barcodeInput.trim().toUpperCase();
    if (!code) return;
    if (scannedUnits.some((u) => u.barcode === code)) {
      notify({ message: `Barcode ${code} already added`, variant: 'warning' });
      return;
    }
    try {
      const res = await returnsApi.lookupSoldBarcode(code);
      setScannedUnits((prev) => [...prev, res.data]);
      setBarcodeInput('');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    }
  };

  const handleProcessReturn = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      notify({ message: 'Please enter a Return Reason.', variant: 'error' });
      return;
    }

    let payload;
    if (mode === 'bill') {
      if (!selectedBill) {
        notify({ message: 'Look up an original sale bill first.', variant: 'error' });
        return;
      }
      const items = Object.entries(billReturnQtys)
        .map(([idx, qty]) => ({ itemIndex: Number(idx), quantity: Number(qty) || 0 }))
        .filter((it) => it.quantity > 0);
      if (items.length === 0) {
        notify({ message: 'Select at least 1 quantity to return.', variant: 'error' });
        return;
      }
      payload = { returnDate, reason: reason.trim(), saleBillId: selectedBill.id, items };
    } else {
      if (scannedUnits.length === 0) {
        notify({ message: 'Scan at least one sold barcode.', variant: 'error' });
        return;
      }
      payload = {
        returnDate,
        reason: reason.trim(),
        barcodes: scannedUnits.map((u) => u.barcode),
      };
    }

    setSaving(true);
    try {
      const res = await returnsApi.createSalesReturn(payload);
      notify({ message: `Processed Sales Return #${res.data.returnNumber}`, variant: 'success' });
      setSelectedBill(null);
      setBillReturnQtys({});
      setScannedUnits([]);
      setReason('');
      setTab('history');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bms-pr-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">Sales Return</h1>
          <p className="bms-page-header__sub">
            Process customer returns by original sale bill or sold barcode and restore inventory.
          </p>
        </div>
      </div>

      {!hideTabs ? (
        <div className="bms-pb-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'record'}
            className={['bms-pb-tab', tab === 'record' ? 'bms-pb-tab--active' : '']
              .filter(Boolean)
              .join(' ')}
            onClick={() => setTab('record')}
          >
            Process Return
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            className={['bms-pb-tab', tab === 'history' ? 'bms-pb-tab--active' : '']
              .filter(Boolean)
              .join(' ')}
            onClick={() => setTab('history')}
          >
            Sales Return Bills
          </button>
        </div>
      ) : null}

      {tab === 'record' ? (
        <form className="bms-pr-card" onSubmit={handleProcessReturn}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
            <div className="bms-np-mode-group" role="tablist" aria-label="Return mode">
              <button
                type="button"
                className={['bms-np-mode-btn', mode === 'bill' ? 'bms-np-mode-btn--active' : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setMode('bill')}
              >
                Bill Lookup
              </button>
              <button
                type="button"
                className={['bms-np-mode-btn', mode === 'barcode' ? 'bms-np-mode-btn--active' : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setMode('barcode')}
              >
                Barcode Scan
              </button>
            </div>
          </div>

          <div className="bms-pr-grid">
            <Input
              label="Return Date"
              type="date"
              required
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
            />
            <Input
              label="Return Reason"
              required
              placeholder="e.g. Wrong size / customer return"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {mode === 'bill' ? (
            <>
              <div className="bms-pr-scan-row">
                <div style={{ flex: 1 }}>
                  <Input
                    label="Find Sale Bill (Bill # or Customer Name)"
                    placeholder="e.g. SB-0001"
                    value={billSearch}
                    onChange={(e) => setBillSearch(e.target.value)}
                  />
                </div>
                <Button type="button" variant="secondary" icon={<Search size={15} />} onClick={handleLookupBill}>
                  Lookup Bill
                </Button>
              </div>

              {selectedBill ? (
                <Table
                  dense
                  rowKey={(_r, i) => i}
                  data={selectedBill.items || []}
                  columns={[
                    { key: 'itemName', header: 'Item' },
                    { key: 'size', header: 'Size' },
                    { key: 'quantity', header: 'Sold', align: 'right', numeric: true },
                    { key: 'returnedQty', header: 'Returned', align: 'right', numeric: true },
                    {
                      key: 'returnNow',
                      header: 'Return Qty',
                      align: 'right',
                      render: (r, idx) => {
                        const max = Math.max(0, r.quantity - (r.returnedQty || 0));
                        return (
                          <input
                            type="number"
                            min="0"
                            max={max}
                            aria-label={`Return qty for ${r.itemName}`}
                            style={{ width: '64px', textAlign: 'right' }}
                            value={billReturnQtys[idx] ?? 0}
                            onChange={(e) =>
                              setBillReturnQtys((prev) => ({
                                ...prev,
                                [idx]: Math.min(max, Math.max(0, Number(e.target.value) || 0)),
                              }))
                            }
                          />
                        );
                      },
                    },
                  ]}
                />
              ) : null}
            </>
          ) : (
            <>
              <div className="bms-pr-scan-row">
                <div style={{ flex: 1 }}>
                  <Input
                    label="Scan Sold Barcode"
                    prefix={<Barcode size={15} />}
                    placeholder="e.g. BC000001"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                  />
                </div>
                <Button type="button" variant="secondary" icon={<Plus size={15} />} onClick={handleAddBarcode}>
                  Add Barcode
                </Button>
              </div>

              <Table
                dense
                data={scannedUnits}
                emptyTitle="No sold barcodes added yet"
                columns={[
                  { key: 'barcode', header: 'Barcode', render: (r) => <span className="mono-text">{r.barcode}</span> },
                  { key: 'itemName', header: 'Item' },
                  { key: 'size', header: 'Size' },
                  {
                    key: 'mrpPaise',
                    header: 'MRP',
                    align: 'right',
                    numeric: true,
                    render: (r) => formatInr(r.mrpPaise),
                  },
                  {
                    key: 'rm',
                    header: '',
                    align: 'right',
                    render: (r) => (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Trash2 size={14} />}
                        onClick={() =>
                          setScannedUnits((prev) => prev.filter((u) => u.barcode !== r.barcode))
                        }
                      />
                    ),
                  },
                ]}
              />
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" loading={saving}>
              Process Sales Return
            </Button>
          </div>
        </form>
      ) : (
        <div className="bms-pr-page">
          <div className="bms-pb-filters">
            <Input
              label="Search"
              placeholder="Search return # or reason..."
              value={historySearch}
              onChange={(e) => {
                setHistorySearch(e.target.value);
                setPage(1);
              }}
            />
            <div />
            <DateRangePicker
              value={period}
              onChange={(next) => {
                setPeriod(next);
                setPage(1);
              }}
            />
          </div>

          <Table
            dense
            data={history}
            loading={loadingList}
            emptyTitle="No sales return bills found"
            columns={[
              { key: 'returnNumber', header: 'Return #', render: (r) => <span className="mono-text">{r.returnNumber}</span> },
              { key: 'returnDate', header: 'Date', numeric: true, render: (r) => formatDate(r.returnDate) },
              { key: 'units', header: 'Items', align: 'right', numeric: true, render: (r) => r.items?.length || 0 },
              { key: 'reason', header: 'Reason' },
              {
                key: 'totalAmountPaise',
                header: 'Refund Value',
                align: 'right',
                numeric: true,
                render: (r) => formatInr(r.totalAmountPaise),
              },
            ]}
            pagination={{
              page,
              pageSize: limit,
              total,
              onPageChange: setPage,
              onPageSizeChange: (next) => {
                setLimit(next);
                setPage(1);
              },
            }}
          />
        </div>
      )}
    </div>
  );
}

export default SalesReturnPage;
