import { useCallback, useEffect, useState } from 'react';
import { Barcode, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  DateRangePicker,
  Input,
  Table,
  useToast,
} from '../../../../shared/index.js';
import exchangesApi from '../../api/exchangesApi.js';
import './ReplacePage.css';

function formatInr(paise = 0) {
  const abs = Math.abs(Number(paise || 0)) / 100;
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return paise < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Customer Exchange ("Replace") dual-pane screen and Replace Bills list (FR-13, DESIGN.md 6.4).
 */
function ReplacePage() {
  const { notify } = useToast();
  const [tab, setTab] = useState('new');

  const [exchangeDate, setExchangeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [note, setNote] = useState('');
  const [discountRs, setDiscountRs] = useState('0');

  const [returnedQuery, setReturnedQuery] = useState('');
  const [returnedItems, setReturnedItems] = useState([]);
  const [newQuery, setNewQuery] = useState('');
  const [newItems, setNewItems] = useState([]);
  const [saving, setSaving] = useState(false);

  const [history, setHistory] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState({ preset: 'all_time', startDate: '', endDate: '' });
  const [loadingList, setLoadingList] = useState(false);

  const loadHistory = useCallback(async () => {
    if (tab !== 'history') return;
    setLoadingList(true);
    try {
      const res = await exchangesApi.list({
        search: search.trim(),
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
  }, [tab, search, period, page, limit, notify]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleAddReturned = async () => {
    const code = returnedQuery.trim().toUpperCase();
    if (!code) return;
    if (returnedItems.some((i) => i.barcode === code)) {
      notify({ message: `Barcode ${code} already added`, variant: 'warning' });
      return;
    }
    try {
      const res = await exchangesApi.lookupSoldBarcode(code);
      setReturnedItems((prev) => [...prev, res.data]);
      setReturnedQuery('');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    }
  };

  const handleAddNew = async () => {
    const q = newQuery.trim();
    if (!q) return;
    try {
      const res = await exchangesApi.lookupAvailableItem(q);
      const match = res.data?.matches?.[0];
      if (!match) {
        notify({ message: `No available item found for "${q}"`, variant: 'error' });
        return;
      }
      if (match.stockSource === 'NEW' && newItems.some((i) => i.unitBarcodeId === match.unitBarcodeId)) {
        notify({ message: `Barcode ${match.barcode} already added`, variant: 'warning' });
        return;
      }
      setNewItems((prev) => [...prev, { ...match, quantity: 1 }]);
      setNewQuery('');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    }
  };

  const returnedTotalPaise = returnedItems.reduce((sum, i) => sum + (i.mrpPaise || 0), 0);
  const newSubtotalPaise = newItems.reduce(
    (sum, i) => sum + (i.quantity || 1) * (i.mrpPaise || 0),
    0
  );
  const discountPaise = Math.min(
    newSubtotalPaise,
    Math.max(0, Math.round((Number(discountRs) || 0) * 100))
  );
  const netDifferencePaise = newSubtotalPaise - discountPaise - returnedTotalPaise;

  const handleSaveExchange = async (e) => {
    e.preventDefault();
    if (returnedItems.length === 0 || newItems.length === 0) {
      notify({
        message: 'Add at least one returned sold item and one replacement item.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const res = await exchangesApi.create({
        exchangeDate,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        returnedBarcodes: returnedItems.map((i) => i.barcode),
        newItems: newItems.map((i) => ({
          stockSource: i.stockSource,
          unitBarcodeId: i.unitBarcodeId,
          oldDataItemId: i.oldDataItemId,
          barcode: i.barcode,
          itemName: i.itemName,
          size: i.size,
          mrpPaise: i.mrpPaise,
          quantity: i.quantity || 1,
        })),
        discountPaise,
        note: note.trim(),
      });
      notify({ message: `Saved Replace Bill #${res.data.exchangeNumber}`, variant: 'success' });
      setReturnedItems([]);
      setNewItems([]);
      setNote('');
      setDiscountRs('0');
      setTab('history');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bms-pb-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">Replace (Exchange)</h1>
          <p className="bms-page-header__sub">
            Process returned sold items and replacement stock in one transaction.
          </p>
        </div>
      </div>

      <div className="bms-pb-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'new'}
          className={['bms-pb-tab', tab === 'new' ? 'bms-pb-tab--active' : '']
            .filter(Boolean)
            .join(' ')}
          onClick={() => setTab('new')}
        >
          New Replace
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
          Replace Bills
        </button>
      </div>

      {tab === 'new' ? (
        <form onSubmit={handleSaveExchange} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="bms-ex-dual">
            <section className="bms-ex-pane">
              <h2 style={{ fontSize: 'var(--text-md)', margin: 0 }}>Returned Sold Item(s)</h2>
              <div className="bms-pr-scan-row">
                <div style={{ flex: 1 }}>
                  <Input
                    label="Sold Barcode"
                    prefix={<Barcode size={15} />}
                    placeholder="Scan sold barcode..."
                    value={returnedQuery}
                    onChange={(e) => setReturnedQuery(e.target.value)}
                  />
                </div>
                <Button type="button" variant="secondary" icon={<Plus size={14} />} onClick={handleAddReturned}>
                  Add Returned
                </Button>
              </div>
              <Table
                dense
                data={returnedItems}
                emptyTitle="No returned items added"
                columns={[
                  { key: 'barcode', header: 'Barcode', render: (r) => <span className="mono-text">{r.barcode}</span> },
                  { key: 'itemName', header: 'Item' },
                  {
                    key: 'mrpPaise',
                    header: 'Value',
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
                          setReturnedItems((prev) => prev.filter((i) => i.barcode !== r.barcode))
                        }
                      />
                    ),
                  },
                ]}
              />
            </section>

            <section className="bms-ex-pane">
              <h2 style={{ fontSize: 'var(--text-md)', margin: 0 }}>New Replacement Item(s)</h2>
              <div className="bms-pr-scan-row">
                <div style={{ flex: 1 }}>
                  <Input
                    label="Available Barcode / Item"
                    prefix={<Barcode size={15} />}
                    placeholder="Scan available barcode..."
                    value={newQuery}
                    onChange={(e) => setNewQuery(e.target.value)}
                  />
                </div>
                <Button type="button" variant="secondary" icon={<Plus size={14} />} onClick={handleAddNew}>
                  Add New
                </Button>
              </div>
              <Table
                dense
                data={newItems}
                rowKey={(_r, idx) => idx}
                emptyTitle="No replacement items added"
                columns={[
                  { key: 'barcode', header: 'Barcode', render: (r) => <span className="mono-text">{r.barcode}</span> },
                  { key: 'itemName', header: 'Item' },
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
                    render: (_r, idx) => (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Trash2 size={14} />}
                        onClick={() => setNewItems((prev) => prev.filter((_i, k) => k !== idx))}
                      />
                    ),
                  },
                ]}
              />
            </section>
          </div>

          <section className="bms-ex-bar">
            <Input
              label="Date"
              type="date"
              value={exchangeDate}
              onChange={(e) => setExchangeDate(e.target.value)}
            />
            <Input
              label="Customer Name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
            <Input
              label="Customer Phone"
              numeric
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
            <Input
              label="Discount on New ₹"
              type="number"
              min="0"
              step="0.01"
              numeric
              prefix="₹"
              value={discountRs}
              onChange={(e) => setDiscountRs(e.target.value)}
            />
            <Input label="Note" value={note} onChange={(e) => setNote(e.target.value)} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
              <Badge variant={netDifferencePaise > 0 ? 'Pending' : 'Paid'} showDot={false}>
                <span className="tabular-nums">
                  {netDifferencePaise >= 0
                    ? `Customer Pays ${formatInr(netDifferencePaise)}`
                    : `Refund / Credit ${formatInr(Math.abs(netDifferencePaise))}`}
                </span>
              </Badge>
              <Button type="submit" variant="primary" loading={saving}>
                Save Exchange
              </Button>
            </div>
          </section>
        </form>
      ) : (
        <div className="bms-pb-page">
          <div className="bms-pb-filters">
            <Input
              label="Search"
              placeholder="Search exchange #, customer, or note..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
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
            emptyTitle="No exchange bills found"
            columns={[
              { key: 'exchangeNumber', header: 'Replace #', render: (r) => <span className="mono-text">{r.exchangeNumber}</span> },
              { key: 'exchangeDate', header: 'Date', numeric: true, render: (r) => formatDate(r.exchangeDate) },
              { key: 'customer', header: 'Customer', render: (r) => r.customerSnapshot?.name || 'Walk-in' },
              {
                key: 'netDifferencePaise',
                header: 'Net Difference',
                align: 'right',
                numeric: true,
                render: (r) => formatInr(r.netDifferencePaise),
              },
              { key: 'note', header: 'Note', render: (r) => r.note || '—' },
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

export default ReplacePage;
