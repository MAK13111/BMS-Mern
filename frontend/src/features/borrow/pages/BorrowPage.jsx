import { useCallback, useEffect, useState } from 'react';
import { CircleAlert, CircleCheck, Clock3, Download, HandCoins, IndianRupee, Printer } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { DataTable } from '@/shared/components/data-table';
import { KpiCard } from '@/shared/components/kpi-card';
import { Modal } from '@/shared/components/modal';
import { PageHeader } from '@/shared/components/page-header';
import { StatusChip } from '@/shared/components/status-chip';
import { downloadCsv, printTableDocument } from '@/shared/lib/export';
import { formatDate, formatINR, formatPaiseINR } from '@/shared/lib/utils';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import borrowApi from '../api/borrowApi.js';

function BorrowLedgerView({ mode }) {
  const isPayables = mode === 'payables';
  const accountType = isPayables ? 'PAYABLE' : 'RECEIVABLE';
  const { isAdmin, permissions } = useAuth();
  const canExport = isAdmin || Boolean(permissions?.canExportReports);
  const { toast } = useToast();

  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    totalPaise: 0,
    paidPaise: 0,
    remainingPaise: 0,
    overdueCount: 0,
    paidTodayPaise: 0,
  });
  const [loading, setLoading] = useState(true);
  const [activeRow, setActiveRow] = useState(null);
  const [payments, setPayments] = useState([]);
  const [amountInput, setAmountInput] = useState('');
  const [payMode, setPayMode] = useState('Cash');
  const [payNote, setPayNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await borrowApi.list({ type: accountType });
      setRecords(res.data?.items || []);
      setSummary(
        res.data?.summary || {
          totalPaise: 0,
          paidPaise: 0,
          remainingPaise: 0,
          overdueCount: 0,
          paidTodayPaise: 0,
        }
      );
    } catch (err) {
      toast({ title: err.message || 'Failed to load borrow records', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [accountType, toast]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  async function openPaymentModal(row) {
    setActiveRow(row);
    setAmountInput(((row.remainingAmountPaise || 0) / 100).toFixed(2));
    setPayMode('Cash');
    setPayNote('');
    setPayments([]);
    try {
      const res = await borrowApi.listPayments(row.id);
      setPayments(res.data?.payments || []);
    } catch (err) {
      toast({ title: err.message || 'Failed to load payment history', variant: 'error' });
    }
  }

  async function handleRecordPayment(event) {
    event.preventDefault();
    if (!activeRow) return;
    const amountPaise = Math.round(Number(amountInput) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0 || amountPaise > activeRow.remainingAmountPaise) {
      toast({
        title: `Enter an amount between ₹0.01 and ${formatPaiseINR(activeRow.remainingAmountPaise)}`,
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      await borrowApi.recordPayment(activeRow.id, {
        amountPaise,
        paymentMode: payMode,
        notes: payNote.trim(),
      });
      toast({
        title: `Recorded ${formatPaiseINR(amountPaise)} for ${activeRow.counterpartyName}`,
        variant: 'success',
      });
      setActiveRow(null);
      await loadAccounts();
    } catch (err) {
      toast({ title: err.message || 'Unable to save payment', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    downloadCsv(
      `bms-borrow-${isPayables ? 'payables' : 'receivables'}.csv`,
      records,
      [
        'billNumber',
        'billDate',
        'counterpartyName',
        'counterpartyPhone',
        'dueDate',
        'totalAmountPaise',
        'paidAmountPaise',
        'remainingAmountPaise',
        'status',
      ]
    );
    toast({ title: `Exported ${records.length} credit bills to CSV`, variant: 'success' });
  }

  function handlePrint() {
    const ok = printTableDocument({
      title: isPayables ? 'Borrow — Payables' : 'Borrow — Receivables',
      subtitle: `Total ${formatPaiseINR(summary.totalPaise)} · Paid ${formatPaiseINR(summary.paidPaise)} · Balance ${formatPaiseINR(summary.remainingPaise)} · Overdue ${summary.overdueCount}`,
      headers: ['Bill #', 'Date', 'Party', 'Phone', 'Due Date', 'Total (₹)', 'Settled (₹)', 'Balance (₹)', 'Status'],
      rows: records.map((r) => [
        r.billNumber,
        formatDate(r.billDate),
        r.counterpartyName,
        r.counterpartyPhone || '',
        r.dueDate ? formatDate(r.dueDate) : '—',
        (r.totalAmountPaise / 100).toFixed(2),
        (r.paidAmountPaise / 100).toFixed(2),
        (r.remainingAmountPaise / 100).toFixed(2),
        r.status,
      ]),
      numericFrom: 5,
    });
    if (!ok) toast({ title: 'Allow pop-ups to print the list', variant: 'warning' });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow={isPayables ? 'Purchase · Payables' : 'Sales · Receivables'}
        title={isPayables ? 'Borrow (Payables)' : 'Borrow (Receivables)'}
        description={
          isPayables
            ? 'Live supplier credit bills, overdue flags, and recorded payouts.'
            : 'Live customer credit dues (udhaar), due dates, and counter collections.'
        }
        actions={
          canExport ? (
            <>
              <Button variant="outline" onClick={handleExportCsv}>
                <Download className="size-4" aria-hidden="true" />
                Export CSV
              </Button>
              <Button variant="outline" onClick={handlePrint}>
                <Printer className="size-4" aria-hidden="true" />
                Print
              </Button>
            </>
          ) : null
        }
      />

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={isPayables ? 'Total Credit Bills' : 'Total Credit Sales'}
          value={formatPaiseINR(summary.totalPaise)}
          icon={HandCoins}
          tone="sand"
          loading={loading}
        />
        <KpiCard
          title={isPayables ? 'Paid Today' : 'Collected Today'}
          value={formatPaiseINR(summary.paidTodayPaise)}
          icon={CircleCheck}
          tone="brand"
          loading={loading}
        />
        <KpiCard
          title={isPayables ? 'Outstanding Payable' : 'Outstanding Receivable'}
          value={formatPaiseINR(summary.remainingPaise)}
          icon={Clock3}
          tone="sky"
          loading={loading}
        />
        <KpiCard
          title="Overdue Bills"
          value={String(summary.overdueCount)}
          icon={CircleAlert}
          tone="clay"
          hint="Past due date"
          loading={loading}
        />
      </section>

      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          searchable
          searchPlaceholder="Search bill # or party…"
          getSearchText={(r) => `${r.billNumber} ${r.counterpartyName} ${r.counterpartyPhone}`}
          filters={[
            {
              id: 'status',
              label: 'Status',
              options: [
                { value: 'all', label: 'All statuses' },
                { value: 'Partial', label: 'Partial' },
                { value: 'Pending', label: 'Pending' },
                { value: 'Overdue', label: 'Overdue' },
                { value: 'Paid', label: 'Paid' },
              ],
              predicate: (r, v) => r.status === v,
            },
          ]}
          data={records}
          rowKey={(r) => r.id}
          itemLabel="credit bills"
          columns={[
            {
              id: 'billNumber',
              header: 'Bill #',
              sortValue: (r) => r.billNumber,
              cell: (r) => (
                <div>
                  <p className="font-mono text-xs font-bold text-ink">{r.billNumber}</p>
                  <p className="text-[11px] text-muted">{formatDate(r.billDate)}</p>
                </div>
              ),
            },
            {
              id: 'counterpartyName',
              header: isPayables ? 'Supplier' : 'Customer',
              sortValue: (r) => r.counterpartyName,
              cell: (r) => (
                <div>
                  <p className="font-semibold text-ink">{r.counterpartyName}</p>
                  <p className="text-[11px] text-muted">{r.counterpartyPhone || '—'}</p>
                </div>
              ),
            },
            {
              id: 'dueDate',
              header: 'Due Date',
              sortValue: (r) => r.dueDate || '',
              cell: (r) => (
                <span className="text-xs font-medium">
                  {r.dueDate ? formatDate(r.dueDate) : '—'}
                </span>
              ),
            },
            {
              id: 'totalAmountPaise',
              header: 'Total',
              align: 'right',
              sortValue: (r) => r.totalAmountPaise,
              cell: (r) => <span className="tnum font-semibold">{formatPaiseINR(r.totalAmountPaise)}</span>,
            },
            {
              id: 'paidAmountPaise',
              header: 'Settled',
              align: 'right',
              cell: (r) => <span className="tnum text-brand-700">{formatPaiseINR(r.paidAmountPaise)}</span>,
            },
            {
              id: 'remainingAmountPaise',
              header: 'Balance Due',
              align: 'right',
              sortValue: (r) => r.remainingAmountPaise,
              cell: (r) => <span className="tnum font-bold text-ink">{formatPaiseINR(r.remainingAmountPaise)}</span>,
            },
            {
              id: 'status',
              header: 'Status',
              cell: (r) => <StatusChip status={r.status} />,
            },
          ]}
          rowActions={(row) => (
            <Button
              size="xs"
              variant={row.remainingAmountPaise > 0 ? 'primary' : 'outline'}
              onClick={() => openPaymentModal(row)}
            >
              <IndianRupee className="size-3" aria-hidden="true" />
              {row.remainingAmountPaise > 0 ? 'Record Payment' : 'History'}
            </Button>
          )}
        />
      </section>

      <Modal
        open={Boolean(activeRow)}
        onOpenChange={(open) => {
          if (!open) setActiveRow(null);
        }}
        title={activeRow ? `${activeRow.counterpartyName} · ${activeRow.billNumber}` : 'Payment'}
        description={
          activeRow
            ? `Remaining balance: ${formatPaiseINR(activeRow.remainingAmountPaise)}`
            : ''
        }
        className="max-w-[520px]"
      >
        {activeRow ? (
          <div className="space-y-5">
            {activeRow.remainingAmountPaise > 0 ? (
              <form onSubmit={handleRecordPayment} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="borrow-pay-amount">Amount ₹</Label>
                    <Input
                      id="borrow-pay-amount"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      className="tnum"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Mode</Label>
                    <Select value={payMode} onValueChange={setPayMode}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Cash">Cash</SelectItem>
                        <SelectItem value="Online">Online / UPI</SelectItem>
                        <SelectItem value="UPI">UPI</SelectItem>
                        <SelectItem value="Bank">Bank Transfer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="borrow-pay-note">Reference / Note</Label>
                  <Input
                    id="borrow-pay-note"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="Optional receipt or UPI ref"
                  />
                </div>
                <Button type="submit" loading={saving} className="w-full">
                  Save Payment
                </Button>
              </form>
            ) : null}

            <div className="border-t border-line pt-4">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                Payment History
              </p>
              {payments.length === 0 ? (
                <p className="mt-2 text-xs text-muted">No payments recorded yet.</p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {payments.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-line bg-canvas/60 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {formatDate(p.paymentDate)} · {p.paymentMode}
                        </p>
                        <p className="text-[11px] text-muted">{p.notes || p.referenceNumber || 'Installment'}</p>
                      </div>
                      <span className="tnum font-bold text-brand-700">{formatINR((p.amountPaise || 0) / 100)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export function PurchaseBorrowPage() {
  return <BorrowLedgerView mode="payables" />;
}

export function SaleBorrowPage() {
  return <BorrowLedgerView mode="receivables" />;
}
