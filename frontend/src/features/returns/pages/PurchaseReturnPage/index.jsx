import { useCallback, useEffect, useState } from 'react';
import { Barcode, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  DateRangePicker,
  Input,
  Select,
  Table,
  useToast,
} from '../../../../shared/index.js';
import { partiesApi } from '../../../parties/index.js';
import returnsApi from '../../api/returnsApi.js';
import './PurchaseReturnPage.css';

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
 * Purchase Return page (FR-08, DESIGN.md 6.5): Record Return + Purchase Return Bills list.
 */
function PurchaseReturnPage({ forcedTab = null, hideTabs = false }) {
  const { notify } = useToast();
  const [internalTab, setInternalTab] = useState('record');
  const tab = forcedTab || internalTab;
  const setTab = (next) => {
    if (!forcedTab) setInternalTab(next);
  };

  const [parties, setParties] = useState([]);
  const [partyId, setPartyId] = useState('');
  const [returnDate, setReturnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scannedUnits, setScannedUnits] = useState([]);
  const [saving, setSaving] = useState(false);

  const [bills, setBills] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState({ preset: 'all_time', startDate: '', endDate: '' });
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState('');

  useEffect(() => {
    partiesApi
      .listParties()
      .then((res) => setParties(res.data || []))
      .catch(() => {});
  }, []);

  const loadHistory = useCallback(async () => {
    if (tab !== 'history') return;
    setLoadingList(true);
    setListError('');
    try {
      const res = await returnsApi.listPurchaseReturns({
        search: search.trim(),
        startDate: period.preset === 'custom' ? period.startDate : '',
        endDate: period.preset === 'custom' ? period.endDate : '',
        page,
        limit,
      });
      setBills(res.data?.items || []);
      setTotal(res.data?.pagination?.total || 0);
    } catch (err) {
      setListError(err.message);
    } finally {
      setLoadingList(false);
    }
  }, [tab, search, period, page, limit]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleAddBarcode = async () => {
    const code = barcodeInput.trim().toUpperCase();
    if (!code) return;
    if (scannedUnits.some((u) => u.barcode === code)) {
      notify({ message: `Barcode ${code} is already added`, variant: 'warning' });
      return;
    }

    try {
      const res = await returnsApi.lookupAvailableBarcode(code);
      setScannedUnits((prev) => [...prev, res.data]);
      setBarcodeInput('');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    }
  };

  const handleSaveReturn = async (e) => {
    e.preventDefault();
    if (!partyId || !reason.trim() || scannedUnits.length === 0) {
      notify({
        message: 'Select a supplier Party, add at least one barcode, and enter a return reason.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const res = await returnsApi.createPurchaseReturn({
        partyId,
        returnDate,
        reason: reason.trim(),
        barcodes: scannedUnits.map((u) => u.barcode),
      });
      notify({
        message: `Saved Purchase Return #${res.data.returnNumber}`,
        variant: 'success',
      });
      setScannedUnits([]);
      setReason('');
      setTab('history');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const totalReturnPaise = scannedUnits.reduce((sum, u) => sum + (u.buyRatePaise || 0), 0);

  return (
    <div className="bms-pr-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">Purchase Return</h1>
          <p className="bms-page-header__sub">
            Return unsold barcoded units back to suppliers and track return bills.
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
            Record Return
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
            Purchase Return Bills
          </button>
        </div>
      ) : null}

      {tab === 'record' ? (
        <form className="bms-pr-card" onSubmit={handleSaveReturn}>
          <div className="bms-pr-grid">
            <Select
              label="Supplier Party"
              required
              searchable
              value={partyId}
              onChange={setPartyId}
              options={parties.map((p) => ({ value: p.id, label: p.name }))}
            />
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
              placeholder="e.g. Defective stitching / wrong size"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div className="bms-pr-scan-row">
            <div style={{ flex: 1 }}>
              <Input
                label="Scan or Enter Unsold Barcode"
                prefix={<Barcode size={15} />}
                placeholder="e.g. BC000001"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddBarcode();
                  }
                }}
              />
            </div>
            <Button type="button" variant="secondary" icon={<Plus size={15} />} onClick={handleAddBarcode}>
              Add Barcode
            </Button>
          </div>

          <Table
            dense
            data={scannedUnits}
            emptyTitle="No barcodes added yet"
            emptyDescription="Scan or enter unsold unit barcodes to return to the supplier."
            columns={[
              {
                key: 'barcode',
                header: 'Barcode',
                render: (r) => <span className="mono-text">{r.barcode}</span>,
              },
              { key: 'itemName', header: 'Item' },
              { key: 'size', header: 'Size' },
              {
                key: 'buyRatePaise',
                header: 'Buy Rate',
                align: 'right',
                numeric: true,
                render: (r) => formatInr(r.buyRatePaise),
              },
              {
                key: 'remove',
                header: '',
                align: 'right',
                render: (r) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${r.barcode}`}
                    icon={<Trash2 size={14} />}
                    onClick={() =>
                      setScannedUnits((prev) => prev.filter((u) => u.barcode !== r.barcode))
                    }
                  />
                ),
              },
            ]}
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 'var(--space-3)',
            }}
          >
            <div className="tabular-nums">
              <strong>Total Units:</strong> {scannedUnits.length} | <strong>Return Value:</strong>{' '}
              {formatInr(totalReturnPaise)}
            </div>
            <Button type="submit" variant="primary" loading={saving}>
              Save Purchase Return
            </Button>
          </div>
        </form>
      ) : (
        <div className="bms-pr-page">
          <div className="bms-pb-filters">
            <Input
              label="Search"
              placeholder="Search return #, party, or reason..."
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
            data={bills}
            loading={loadingList}
            error={listError}
            onRetry={loadHistory}
            emptyTitle="No purchase return bills found"
            columns={[
              {
                key: 'returnNumber',
                header: 'Return #',
                render: (r) => <span className="mono-text">{r.returnNumber}</span>,
              },
              {
                key: 'returnDate',
                header: 'Date',
                numeric: true,
                render: (r) => formatDate(r.returnDate),
              },
              { key: 'partyName', header: 'Party' },
              {
                key: 'units',
                header: 'Units',
                align: 'right',
                numeric: true,
                render: (r) => r.items?.length || 0,
              },
              { key: 'reason', header: 'Reason' },
              {
                key: 'totalAmountPaise',
                header: 'Total',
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

export default PurchaseReturnPage;
