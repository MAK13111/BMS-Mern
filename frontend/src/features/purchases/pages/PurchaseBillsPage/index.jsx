import { useCallback, useEffect, useState } from 'react';
import { Barcode, Eye, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  DateRangePicker,
  Input,
  Modal,
  Select,
  Table,
  useToast,
} from '../../../../shared/index.js';
import purchasesApi from '../../api/purchasesApi.js';
import BarcodeLabelSheetModal from '../../components/BarcodeLabelSheetModal/index.jsx';
import { formatInrFromPaise } from '../../utils/barcodeSvg.js';
import './PurchaseBillsPage.css';

function formatBillDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Purchase Bills listing, inspection, barcode printing, and Admin deletion (FR-05..FR-07).
 */
function PurchaseBillsPage({ isAdmin = false }) {
  const { notify } = useToast();
  const [tab, setTab] = useState('active');
  const [paymentType, setPaymentType] = useState('');
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState({ preset: 'all_time', startDate: '', endDate: '' });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const [bills, setBills] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [inspectBill, setInspectBill] = useState(null);
  const [barcodeModal, setBarcodeModal] = useState({ open: false, billNumber: '', barcodes: [] });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBlocked, setDeleteBlocked] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadBills = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await purchasesApi.list({
        deleted: tab === 'deleted' ? 'true' : 'false',
        paymentType,
        search: search.trim(),
        startDate: period.preset === 'custom' ? period.startDate : '',
        endDate: period.preset === 'custom' ? period.endDate : '',
        page,
        limit,
      });
      setBills(res.data?.items || []);
      setTotal(res.data?.pagination?.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, paymentType, search, period, page, limit]);

  useEffect(() => {
    const timer = setTimeout(loadBills, 200);
    return () => clearTimeout(timer);
  }, [loadBills]);

  const handleOpenBarcodes = async (bill) => {
    try {
      const res = await purchasesApi.getBarcodes(bill.id);
      setBarcodeModal({
        open: true,
        billNumber: bill.billNumber,
        barcodes: res.data?.barcodes || [],
      });
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteBlocked('');
    try {
      await purchasesApi.remove(deleteTarget.id);
      notify({ message: `Deleted Purchase Bill #${deleteTarget.billNumber}`, variant: 'success' });
      setDeleteTarget(null);
      await loadBills();
    } catch (err) {
      if (err.status === 409) {
        setDeleteBlocked(err.message);
      } else {
        notify({ message: err.message, variant: 'error' });
      }
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'billNumber',
      header: 'Bill #',
      render: (row) => <span className="mono-text">{row.billNumber}</span>,
    },
    {
      key: 'billDate',
      header: 'Date',
      numeric: true,
      render: (row) => <span className="tabular-nums">{formatBillDate(row.billDate)}</span>,
    },
    { key: 'party', header: 'Party', render: (row) => row.partySnapshot?.name || '—' },
    {
      key: 'paymentType',
      header: 'Mode',
      render: (row) => (
        <Badge variant={row.paymentType === 'Cash' ? 'Cash' : 'Pending'} showDot={false}>
          {row.paymentType}
        </Badge>
      ),
    },
    {
      key: 'netPayablePaise',
      header: 'Net Payable',
      align: 'right',
      numeric: true,
      render: (row) => formatInrFromPaise(row.netPayablePaise),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div style={{ display: 'inline-flex', gap: 'var(--space-2)' }}>
          <Button
            size="sm"
            variant="secondary"
            icon={<Eye size={14} />}
            onClick={() => setInspectBill(row)}
          >
            Inspect
          </Button>
          {tab === 'active' ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<Barcode size={14} />}
              onClick={() => handleOpenBarcodes(row)}
            >
              Barcodes
            </Button>
          ) : null}
          {isAdmin && tab === 'active' ? (
            <Button
              size="sm"
              variant="danger-outline"
              icon={<Trash2 size={14} />}
              onClick={() => {
                setDeleteBlocked('');
                setDeleteTarget(row);
              }}
            >
              Delete
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="bms-pb-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">Purchase Bills</h1>
          <p className="bms-page-header__sub">
            Review supplier bills, print unit barcode sheets, and inspect deleted bills.
          </p>
        </div>
      </div>

      <div className="bms-pb-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          className={['bms-pb-tab', tab === 'active' ? 'bms-pb-tab--active' : '']
            .filter(Boolean)
            .join(' ')}
          onClick={() => {
            setTab('active');
            setPage(1);
          }}
        >
          Active Purchase Bills
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'deleted'}
          className={['bms-pb-tab', tab === 'deleted' ? 'bms-pb-tab--active' : '']
            .filter(Boolean)
            .join(' ')}
          onClick={() => {
            setTab('deleted');
            setPage(1);
          }}
        >
          Deleted Bills
        </button>
      </div>

      <div className="bms-pb-filters">
        <Input
          label="Search"
          placeholder="Search bill #, invoice #, or party..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          label="Payment Type"
          value={paymentType}
          onChange={(val) => {
            setPaymentType(val);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All (Cash & Credit)' },
            { value: 'Cash', label: 'Cash' },
            { value: 'Credited', label: 'Credited' },
          ]}
        />
        <DateRangePicker
          value={period}
          onChange={(next) => {
            setPeriod(next);
            setPage(1);
          }}
        />
      </div>

      <Table
        columns={columns}
        data={bills}
        dense
        loading={loading}
        error={error}
        onRetry={loadBills}
        emptyTitle={tab === 'deleted' ? 'No deleted purchase bills' : 'No purchase bills found'}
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

      <Modal
        open={Boolean(inspectBill)}
        onClose={() => setInspectBill(null)}
        title={`Purchase Bill #${inspectBill?.billNumber || ''}`}
        size="lg"
      >
        {inspectBill ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div>
              <strong>Supplier:</strong> {inspectBill.partySnapshot?.name} | <strong>Date:</strong>{' '}
              {formatBillDate(inspectBill.billDate)} | <strong>Mode:</strong>{' '}
              {inspectBill.paymentType}
            </div>
            <Table
              dense
              rowKey={(_r, i) => i}
              data={inspectBill.items || []}
              columns={[
                { key: 'itemName', header: 'Item' },
                { key: 'departmentName', header: 'Department' },
                { key: 'size', header: 'Size' },
                { key: 'quantity', header: 'Qty', align: 'right', numeric: true },
                {
                  key: 'buyRatePaise',
                  header: 'Buy Rate',
                  align: 'right',
                  numeric: true,
                  render: (r) => formatInrFromPaise(r.buyRatePaise),
                },
                {
                  key: 'intendedSellPricePaise',
                  header: 'Sell MRP',
                  align: 'right',
                  numeric: true,
                  render: (r) => formatInrFromPaise(r.intendedSellPricePaise),
                },
                {
                  key: 'lineCostPaise',
                  header: 'Line Cost',
                  align: 'right',
                  numeric: true,
                  render: (r) => formatInrFromPaise(r.lineCostPaise),
                },
              ]}
            />
          </div>
        ) : null}
      </Modal>

      <BarcodeLabelSheetModal
        open={barcodeModal.open}
        onClose={() => setBarcodeModal({ open: false, billNumber: '', barcodes: [] })}
        billNumber={barcodeModal.billNumber}
        barcodes={barcodeModal.barcodes}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteBlocked('');
        }}
        onConfirm={handleConfirmDelete}
        title={`Delete Purchase Bill #${deleteTarget?.billNumber || ''}?`}
        message="Eligible bills (0 units sold) will be moved to Deleted Bills and their unsold stock removed."
        blockedReason={deleteBlocked}
        confirmLabel="Delete Bill"
        loading={deleting}
      />
    </div>
  );
}

export default PurchaseBillsPage;
