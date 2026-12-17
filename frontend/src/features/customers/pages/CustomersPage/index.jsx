import { useCallback, useEffect, useState } from 'react';
import { History, Pencil, Plus } from 'lucide-react';
import { Badge, Button, Input, Modal, Table, useToast } from '../../../../shared/index.js';
import customersApi from '../../api/customersApi.js';
import './CustomersPage.css';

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
 * Dedicated Customer directory and per-customer history viewer (FR-26, DESIGN.md 6.7).
 */
function CustomersPage() {
  const { notify } = useToast();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [historyData, setHistoryData] = useState(null);
  const [historyTab, setHistoryTab] = useState('sales');

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await customersApi.list(search.trim());
      setCustomers(res.data?.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadCustomers, 200);
    return () => clearTimeout(timer);
  }, [loadCustomers]);

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Customer name is required.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await customersApi.update(editing.id, form);
        notify({ message: `Updated customer "${form.name.trim()}"`, variant: 'success' });
      } else {
        await customersApi.create(form);
        notify({ message: `Added customer "${form.name.trim()}"`, variant: 'success' });
      }
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (customer) => {
    try {
      const res = await customersApi.getHistory(customer.id);
      setHistoryData(res.data);
      setHistoryTab('sales');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    }
  };

  const columns = [
    { key: 'name', header: 'Customer Name' },
    {
      key: 'phone',
      header: 'Phone',
      numeric: true,
      render: (r) => <span className="tabular-nums">{r.phone || '—'}</span>,
    },
    {
      key: 'outstandingCreditPaise',
      header: 'Outstanding Credit',
      align: 'right',
      numeric: true,
      render: (r) => (
        <Badge variant={r.outstandingCreditPaise > 0 ? 'Pending' : 'Paid'} showDot={false}>
          <span className="tabular-nums">{formatInr(r.outstandingCreditPaise)}</span>
        </Badge>
      ),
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
            icon={<History size={14} />}
            onClick={() => openHistory(r)}
          >
            History
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Pencil size={14} />}
            onClick={() => {
              setEditing(r);
              setForm({ name: r.name, phone: r.phone || '' });
              setFormError('');
              setModalOpen(true);
            }}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="bms-cust-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">Customers</h1>
          <p className="bms-page-header__sub">
            Search customers, update contact details, and inspect purchase, return, and credit
            history.
          </p>
        </div>
        <Button
          variant="primary"
          icon={<Plus size={16} />}
          onClick={() => {
            setEditing(null);
            setForm({ name: '', phone: '' });
            setFormError('');
            setModalOpen(true);
          }}
        >
          Add Customer
        </Button>
      </div>

      <div style={{ width: 'min(340px, 100%)' }}>
        <Input
          label="Search Customers"
          placeholder="Search by name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Table
        columns={columns}
        data={customers}
        loading={loading}
        error={error}
        onRetry={loadCustomers}
        emptyTitle="No customers yet"
        emptyDescription="Customers added directly or during POS billing appear here."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Customer — ${editing.name}` : 'Add Customer'}
        size="sm"
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="customer-form" variant="primary" loading={saving}>
              {editing ? 'Save Changes' : 'Add Customer'}
            </Button>
          </>
        }
      >
        <form id="customer-form" className="bms-form-stack" onSubmit={handleSave}>
          <Input
            label="Customer Name"
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            error={formError}
          />
          <Input
            label="Phone"
            numeric
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(historyData)}
        onClose={() => setHistoryData(null)}
        title={`Customer History — ${historyData?.customer?.name || ''}`}
        size="lg"
      >
        {historyData ? (
          <div>
            <div className="bms-cust-tabs" role="tablist">
              {[
                { id: 'sales', label: `Sale Bills (${historyData.saleBills?.length || 0})` },
                {
                  id: 'returns',
                  label: `Returns & Exchanges (${
                    (historyData.returnBills?.length || 0) +
                    (historyData.exchangeBills?.length || 0)
                  })`,
                },
                {
                  id: 'credit',
                  label: `Credit Balance (${formatInr(
                    historyData.customer?.outstandingCreditPaise || 0
                  )})`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={historyTab === t.id}
                  className={['bms-pb-tab', historyTab === t.id ? 'bms-pb-tab--active' : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setHistoryTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {historyTab === 'sales' ? (
              <Table
                dense
                data={historyData.saleBills || []}
                emptyTitle="No sale bills for this customer"
                columns={[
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
                  { key: 'paymentMode', header: 'Mode' },
                  {
                    key: 'netPayablePaise',
                    header: 'Total',
                    align: 'right',
                    numeric: true,
                    render: (r) => formatInr(r.netPayablePaise),
                  },
                ]}
              />
            ) : historyTab === 'returns' ? (
              <Table
                dense
                data={[
                  ...(historyData.returnBills || []).map((b) => ({
                    id: b.id,
                    number: b.returnNumber,
                    type: 'Sales Return',
                    date: b.returnDate,
                    amountPaise: b.totalAmountPaise,
                  })),
                  ...(historyData.exchangeBills || []).map((b) => ({
                    id: b.id,
                    number: b.exchangeNumber,
                    type: 'Exchange',
                    date: b.exchangeDate,
                    amountPaise: b.netDifferencePaise,
                  })),
                ]}
                emptyTitle="No returns or exchanges for this customer"
                columns={[
                  {
                    key: 'number',
                    header: 'Bill #',
                    render: (r) => <span className="mono-text">{r.number}</span>,
                  },
                  { key: 'type', header: 'Type' },
                  {
                    key: 'date',
                    header: 'Date',
                    numeric: true,
                    render: (r) => formatDate(r.date),
                  },
                  {
                    key: 'amountPaise',
                    header: 'Amount',
                    align: 'right',
                    numeric: true,
                    render: (r) => formatInr(r.amountPaise),
                  },
                ]}
              />
            ) : (
              <div style={{ padding: 'var(--space-4)', fontSize: 'var(--text-md)' }}>
                <strong>Outstanding Credit Balance:</strong>{' '}
                <span className="tabular-nums">
                  {formatInr(historyData.customer?.outstandingCreditPaise || 0)}
                </span>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default CustomersPage;
