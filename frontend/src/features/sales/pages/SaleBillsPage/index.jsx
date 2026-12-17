import { useCallback, useEffect, useState } from 'react';
import { Pencil, Printer } from 'lucide-react';
import {
  Badge,
  Button,
  DateRangePicker,
  Input,
  Modal,
  Select,
  Table,
  useToast,
} from '../../../../shared/index.js';
import salesApi from '../../api/salesApi.js';
import ReceiptPreviewModal from '../../components/ReceiptPreviewModal/index.jsx';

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
 * Sale Bills listing, receipt/digital sharing, and Edit Sale Bill modal (FR-11, FR-12, FR-30).
 */
function SaleBillsPage({ canEditSaleBills = true }) {
  const { notify } = useToast();
  const [paymentCategory, setPaymentCategory] = useState('');
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState({ preset: 'all_time', startDate: '', endDate: '' });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const [bills, setBills] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [receiptBill, setReceiptBill] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    billNumber: '',
    billDate: '',
    customerName: '',
    customerPhone: '',
    discountRs: '0',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadBills = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await salesApi.list({
        paymentCategory,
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
  }, [paymentCategory, search, period, page, limit]);

  useEffect(() => {
    const timer = setTimeout(loadBills, 200);
    return () => clearTimeout(timer);
  }, [loadBills]);

  const openEdit = (bill) => {
    setEditTarget(bill);
    setEditForm({
      billNumber: bill.billNumber,
      billDate: bill.billDate ? String(bill.billDate).slice(0, 10) : '',
      customerName: bill.customerSnapshot?.name || '',
      customerPhone: bill.customerSnapshot?.phone || '',
      discountRs: ((bill.discountAmountPaise || 0) / 100).toFixed(2),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await salesApi.update(editTarget.id, {
        billNumber: editForm.billNumber.trim(),
        billDate: editForm.billDate,
        customerName: editForm.customerName.trim(),
        customerPhone: editForm.customerPhone.trim(),
        discountAmountPaise: Math.max(0, Math.round((Number(editForm.discountRs) || 0) * 100)),
      });
      notify({ message: `Updated Sale Bill #${editForm.billNumber}`, variant: 'success' });
      setEditTarget(null);
      await loadBills();
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSavingEdit(false);
    }
  };

  const columns = [
    {
      key: 'billNumber',
      header: 'Bill #',
      render: (r) => <span className="mono-text">{r.billNumber}</span>,
    },
    {
      key: 'billDate',
      header: 'Date',
      numeric: true,
      render: (r) => formatDate(r.billDate),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (r) => r.customerSnapshot?.name || 'Walk-in Customer',
    },
    {
      key: 'items',
      header: 'Items',
      align: 'right',
      numeric: true,
      render: (r) => r.items?.length || 0,
    },
    {
      key: 'paymentMode',
      header: 'Mode',
      render: (r) => (
        <Badge variant={r.paymentCategory === 'Cash' ? 'Cash' : 'Pending'} showDot={false}>
          {r.paymentMode}
        </Badge>
      ),
    },
    {
      key: 'netPayablePaise',
      header: 'Total',
      align: 'right',
      numeric: true,
      render: (r) => formatInr(r.netPayablePaise),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div style={{ display: 'inline-flex', gap: 'var(--space-2)' }}>
          <Button
            size="sm"
            variant="secondary"
            icon={<Printer size={14} />}
            onClick={() => setReceiptBill(r)}
          >
            Receipt / Share
          </Button>
          {canEditSaleBills ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<Pencil size={14} />}
              onClick={() => openEdit(r)}
            >
              Edit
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
          <h1 className="bms-page-header__title">Sale Bills</h1>
          <p className="bms-page-header__sub">
            View, filter, print receipts, share digital bills, and update sale records.
          </p>
        </div>
      </div>

      <div className="bms-pb-filters">
        <Input
          label="Search"
          placeholder="Search bill #, customer name, or phone..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          label="Payment Category"
          value={paymentCategory}
          onChange={(val) => {
            setPaymentCategory(val);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All (Cash & Credited)' },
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
        dense
        columns={columns}
        data={bills}
        loading={loading}
        error={error}
        onRetry={loadBills}
        emptyTitle="No sale bills found"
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

      <ReceiptPreviewModal
        open={Boolean(receiptBill)}
        onClose={() => setReceiptBill(null)}
        bill={receiptBill}
      />

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Sale Bill #${editTarget?.billNumber || ''}`}
        size="sm"
        busy={savingEdit}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditTarget(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button type="submit" form="edit-sale-form" variant="primary" loading={savingEdit}>
              Save Updates
            </Button>
          </>
        }
      >
        <form id="edit-sale-form" className="bms-form-stack" onSubmit={handleSaveEdit}>
          <Input
            label="Bill #"
            required
            value={editForm.billNumber}
            onChange={(e) => setEditForm((p) => ({ ...p, billNumber: e.target.value }))}
          />
          <Input
            label="Bill Date"
            type="date"
            required
            value={editForm.billDate}
            onChange={(e) => setEditForm((p) => ({ ...p, billDate: e.target.value }))}
          />
          <Input
            label="Customer Name"
            value={editForm.customerName}
            onChange={(e) => setEditForm((p) => ({ ...p, customerName: e.target.value }))}
          />
          <Input
            label="Customer Phone"
            numeric
            value={editForm.customerPhone}
            onChange={(e) => setEditForm((p) => ({ ...p, customerPhone: e.target.value }))}
          />
          <Input
            label="Bill Discount ₹"
            type="number"
            min="0"
            step="0.01"
            numeric
            prefix="₹"
            value={editForm.discountRs}
            onChange={(e) => setEditForm((p) => ({ ...p, discountRs: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  );
}

export default SaleBillsPage;
