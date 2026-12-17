import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  NotebookPen,
  Pencil,
  Plus,
  Printer,
  ScrollText,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/features/auth';
import { DataTable } from '@/shared/components/data-table';
import { DateRangePicker, getPresetRange } from '@/shared/components/date-range-picker';
import { KpiCard } from '@/shared/components/kpi-card';
import { Modal } from '@/shared/components/modal';
import { PageHeader } from '@/shared/components/page-header';
import { StatusChip } from '@/shared/components/status-chip';
import { downloadCsv, printTableDocument } from '@/shared/lib/export';
import { formatDate, formatPaiseINR, todayISO } from '@/shared/lib/utils';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import accountingApi from '../api/accountingApi.js';

const ACCOUNT_GROUPS = [
  'Cash-in-Hand',
  'Bank Accounts',
  'Sundry Debtors',
  'Sundry Creditors',
  'Sales Accounts',
  'Purchase Accounts',
  'Indirect Expenses',
  'Indirect Income',
  'Capital Account',
];

function useCanExport() {
  const { isAdmin, permissions } = useAuth();
  return isAdmin || Boolean(permissions?.canExportReports);
}

function ExportActions({ onCsv, onPrint }) {
  return (
    <>
      <Button variant="outline" onClick={onCsv}>
        <Download className="size-4" aria-hidden="true" />
        Export CSV
      </Button>
      <Button variant="outline" onClick={onPrint}>
        <Printer className="size-4" aria-hidden="true" />
        Print
      </Button>
    </>
  );
}

export function LedgersPage() {
  const { isAdmin } = useAuth();
  const canExport = useCanExport();
  const { toast } = useToast();
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [name, setName] = useState('');
  const [group, setGroup] = useState('Indirect Expenses');
  const [opening, setOpening] = useState('0');
  const [openingType, setOpeningType] = useState('Dr');
  const [contactNumber, setContactNumber] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await accountingApi.listLedgers();
      setLedgers(res.data || []);
    } catch (err) {
      toast({ title: err.message || 'Failed to load ledgers', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  function clearForm() {
    setEditingId(null);
    setName('');
    setGroup('Indirect Expenses');
    setOpening('0');
    setOpeningType('Dr');
    setContactNumber('');
    setAddress('');
    setGstNumber('');
  }

  function openCreate() {
    clearForm();
    setModalOpen(true);
  }

  function openEdit(ledger) {
    setEditingId(ledger.id);
    setName(ledger.name || '');
    setGroup(ledger.accountGroup || 'Indirect Expenses');
    setOpening(String((ledger.openingBalancePaise || 0) / 100));
    setOpeningType(ledger.openingBalanceType || 'Dr');
    setContactNumber(ledger.contactNumber || '');
    setAddress(ledger.address || '');
    setGstNumber(ledger.gstNumber || '');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      accountGroup: group,
      openingBalancePaise: Math.round((Number(opening) || 0) * 100),
      openingBalanceType: openingType,
      contactNumber: contactNumber.trim(),
      address: address.trim(),
      gstNumber: gstNumber.trim(),
    };
    try {
      if (editingId) {
        await accountingApi.updateLedger(editingId, payload);
        toast({ title: `Ledger "${name.trim()}" updated`, variant: 'success' });
      } else {
        await accountingApi.createLedger(payload);
        toast({ title: `Ledger "${name.trim()}" created`, variant: 'success' });
      }
      clearForm();
      setModalOpen(false);
      await load();
    } catch (err) {
      toast({ title: err.message || 'Could not save ledger', variant: 'error' });
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await accountingApi.deleteLedger(deleteTarget.id);
      toast({ title: `Ledger "${deleteTarget.name}" deleted`, variant: 'success' });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast({ title: err.message || 'Could not delete ledger', variant: 'error' });
    }
  }

  function handleExportCsv() {
    downloadCsv(
      'bms-ledgers.csv',
      ledgers,
      ['name', 'accountGroup', 'openingBalancePaise', 'openingBalanceType', 'currentBalancePaise', 'balanceSide']
    );
    toast({ title: `Exported ${ledgers.length} ledgers to CSV`, variant: 'success' });
  }

  function handlePrint() {
    printTableDocument({
      title: 'Chart of Accounts',
      subtitle: `Ledgers as on ${todayISO()}`,
      headers: ['Ledger', 'Group', 'Opening (₹)', 'Current Balance (₹)', 'Side'],
      rows: ledgers.map((l) => [
        l.name,
        l.accountGroup,
        (l.openingBalancePaise / 100).toFixed(2),
        (l.currentBalancePaise / 100).toFixed(2),
        l.balanceSide,
      ]),
      numericFrom: 2,
    });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Tally · Chart of Accounts"
        title="Ledgers"
        description="Live MongoDB ledger balances under standard accounting groups."
        actions={
          <>
            {canExport ? (
              <ExportActions onCsv={handleExportCsv} onPrint={handlePrint} />
            ) : null}
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Create Ledger
            </Button>
          </>
        }
      />
      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          searchable
          getSearchText={(r) => `${r.name} ${r.accountGroup} ${r.contactNumber || ''}`}
          data={ledgers}
          rowKey={(r) => r.id}
          columns={[
            {
              id: 'name',
              header: 'Ledger Name',
              cell: (r) => (
                <div>
                  <p className="font-semibold text-ink">{r.name}</p>
                  {r.contactNumber || r.gstNumber ? (
                    <p className="text-[11px] text-muted">
                      {[r.contactNumber, r.gstNumber].filter(Boolean).join(' · ')}
                    </p>
                  ) : null}
                </div>
              ),
            },
            { id: 'accountGroup', header: 'Under Group', cell: (r) => <StatusChip status={r.accountGroup} dot={false} /> },
            { id: 'openingBalancePaise', header: 'Opening', align: 'right', cell: (r) => <span className="tnum">{formatPaiseINR(r.openingBalancePaise)} {r.openingBalanceType}</span> },
            {
              id: 'currentBalancePaise',
              header: 'Current Balance',
              align: 'right',
              cell: (r) => (
                <span className="tnum font-bold text-ink">
                  {formatPaiseINR(r.currentBalancePaise)} <span className="text-[10px] font-semibold text-muted">{r.balanceSide}</span>
                </span>
              ),
            },
            {
              id: 'actions',
              header: 'Actions',
              cell: (r) => (
                <div className="flex items-center gap-1.5">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => openEdit(r)}
                    aria-label={`Edit ledger ${r.name}`}
                  >
                    <Pencil className="size-3" aria-hidden="true" />
                    Edit
                  </Button>
                  {isAdmin && !r.isSystem ? (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setDeleteTarget(r)}
                      aria-label={`Delete ledger ${r.name}`}
                    >
                      <Trash2 className="size-3" aria-hidden="true" />
                      Delete
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </section>

      <Modal
        open={modalOpen}
        onOpenChange={(next) => {
          setModalOpen(next);
          if (!next) clearForm();
        }}
        title={editingId ? 'Edit Ledger' : 'Create Ledger'}
        className="max-w-[480px]"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ledger-name">Ledger Name</Label>
            <Input id="ledger-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Electricity Expense" required />
          </div>
          <div className="space-y-1.5">
            <Label>Account Group</Label>
            <Select value={group} onValueChange={setGroup}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ACCOUNT_GROUPS.map((g) => (
                  <SelectItem key={g} value={g}>{g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ledger-opening">Opening Balance ₹</Label>
              <Input id="ledger-opening" type="number" min="0" step="0.01" value={opening} onChange={(e) => setOpening(e.target.value)} className="tnum" />
            </div>
            <div className="space-y-1.5">
              <Label>Balance Side</Label>
              <Select value={openingType} onValueChange={setOpeningType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Dr">Dr</SelectItem>
                  <SelectItem value="Cr">Cr</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ledger-contact">Contact Number</Label>
              <Input id="ledger-contact" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} placeholder="Optional" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ledger-gst">GST Number</Label>
              <Input id="ledger-gst" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} placeholder="Optional" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ledger-address">Address</Label>
            <Input id="ledger-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Optional" />
          </div>
          <Button type="submit" className="w-full">{editingId ? 'Update Ledger' : 'Save Ledger'}</Button>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null);
        }}
        title="Delete Ledger?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? System ledgers and ledgers with posted vouchers cannot be deleted.`
            : ''
        }
        className="max-w-[420px]"
      >
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete}>Delete Ledger</Button>
        </div>
      </Modal>
    </div>
  );
}

export function VouchersPage() {
  const canExport = useCanExport();
  const { toast } = useToast();
  const [vouchers, setVouchers] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [type, setType] = useState('Payment');
  const [debitLedgerId, setDebitLedgerId] = useState('');
  const [creditLedgerId, setCreditLedgerId] = useState('');
  const [amount, setAmount] = useState('');
  const [narration, setNarration] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [vRes, lRes] = await Promise.all([
        accountingApi.listVouchers(),
        accountingApi.listLedgers(),
      ]);
      setVouchers(vRes.data || []);
      const ls = lRes.data || [];
      setLedgers(ls);
      if (ls.length >= 2) {
        setDebitLedgerId((cur) => cur || ls[0].id);
        setCreditLedgerId((cur) => cur || ls[1].id);
      }
    } catch (err) {
      toast({ title: err.message || 'Failed to load vouchers', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditingId(null);
    setType('Payment');
    setAmount('');
    setNarration('');
    setOpen(true);
  }

  function openEdit(voucher) {
    setEditingId(voucher.id);
    setType(voucher.voucherType);
    setDebitLedgerId(voucher.debitLedgerId || '');
    setCreditLedgerId(voucher.creditLedgerId || '');
    setAmount(String((voucher.amountPaise || 0) / 100));
    setNarration(voucher.narration || '');
    setOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    const amountPaise = Math.round((Number(amount) || 0) * 100);
    if (!amountPaise || amountPaise <= 0) return;
    const payload = {
      voucherType: type,
      debitLedgerId,
      creditLedgerId,
      amountPaise,
      narration: narration.trim(),
    };
    try {
      if (editingId) {
        await accountingApi.updateVoucher(editingId, payload);
        toast({ title: `${type} voucher updated`, variant: 'success' });
      } else {
        await accountingApi.createVoucher(payload);
        toast({ title: `${type} voucher posted to MongoDB`, variant: 'success' });
      }
      setAmount('');
      setNarration('');
      setEditingId(null);
      setOpen(false);
      await load();
    } catch (err) {
      toast({ title: err.message || 'Could not save voucher', variant: 'error' });
    }
  }

  function handleExportCsv() {
    downloadCsv(
      'bms-vouchers.csv',
      vouchers,
      ['voucherNumber', 'voucherDate', 'voucherType', 'debitLedgerName', 'creditLedgerName', 'amountPaise', 'narration']
    );
    toast({ title: `Exported ${vouchers.length} vouchers to CSV`, variant: 'success' });
  }

  function handlePrint() {
    printTableDocument({
      title: 'Voucher Register',
      subtitle: `As on ${todayISO()}`,
      headers: ['Voucher #', 'Date', 'Type', 'Debit', 'Credit', 'Amount (₹)', 'Narration'],
      rows: vouchers.map((v) => [
        v.voucherNumber,
        formatDate(v.voucherDate),
        v.voucherType,
        v.debitLedgerName,
        v.creditLedgerName,
        (v.amountPaise / 100).toFixed(2),
        v.narration,
      ]),
      numericFrom: 5,
    });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Tally · Double Entry"
        title="Vouchers"
        description="Balanced Payment, Receipt, Contra, Journal, and auto-generated Sales/Purchase vouchers."
        actions={
          <>
            {canExport ? (
              <ExportActions onCsv={handleExportCsv} onPrint={handlePrint} />
            ) : null}
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" />
              New Voucher
            </Button>
          </>
        }
      />
      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          searchable
          getSearchText={(r) => `${r.voucherNumber} ${r.debitLedgerName} ${r.creditLedgerName} ${r.narration}`}
          filters={[
            {
              id: 'voucherType',
              label: 'Type',
              options: [
                { value: 'all', label: 'All types' },
                { value: 'Payment', label: 'Payment' },
                { value: 'Receipt', label: 'Receipt' },
                { value: 'Contra', label: 'Contra' },
                { value: 'Journal', label: 'Journal' },
                { value: 'Sales', label: 'Sales (Auto)' },
                { value: 'Purchase', label: 'Purchase (Auto)' },
              ],
              predicate: (r, v) => r.voucherType === v,
            },
          ]}
          data={vouchers}
          rowKey={(r) => r.id}
          columns={[
            { id: 'voucherNumber', header: 'Voucher #', cell: (r) => <span className="font-mono text-xs font-bold">{r.voucherNumber}</span> },
            { id: 'voucherDate', header: 'Date', cell: (r) => formatDate(r.voucherDate) },
            { id: 'voucherType', header: 'Type', cell: (r) => <StatusChip status={r.voucherType} tone={r.isAutoGenerated ? 'neutral' : 'brand'} dot={false} /> },
            { id: 'debitLedgerName', header: 'Debit (Dr)', cell: (r) => r.debitLedgerName },
            { id: 'creditLedgerName', header: 'Credit (Cr)', cell: (r) => r.creditLedgerName },
            { id: 'amountPaise', header: 'Amount', align: 'right', cell: (r) => <span className="tnum font-bold">{formatPaiseINR(r.amountPaise)}</span> },
            { id: 'narration', header: 'Narration', cell: (r) => <span className="text-xs text-muted">{r.narration}</span> },
            {
              id: 'actions',
              header: 'Actions',
              cell: (r) =>
                r.isAutoGenerated ? (
                  <span className="text-[11px] text-muted">Auto</span>
                ) : (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => openEdit(r)}
                    aria-label={`Edit voucher ${r.voucherNumber}`}
                  >
                    <Pencil className="size-3" aria-hidden="true" />
                    Edit
                  </Button>
                ),
            },
          ]}
        />
      </section>

      <Modal
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setEditingId(null);
        }}
        title={editingId ? 'Edit Accounting Voucher' : 'Record Accounting Voucher'}
        className="max-w-[500px]"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Voucher Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Payment">Payment</SelectItem>
                <SelectItem value="Receipt">Receipt</SelectItem>
                <SelectItem value="Contra">Contra</SelectItem>
                <SelectItem value="Journal">Journal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Debit Ledger (Dr)</Label>
              <Select value={debitLedgerId} onValueChange={setDebitLedgerId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ledgers.map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Credit Ledger (Cr)</Label>
              <Select value={creditLedgerId} onValueChange={setCreditLedgerId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ledgers.map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="v-amount">Amount ₹</Label>
            <Input id="v-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="tnum" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="v-note">Narration</Label>
            <Input id="v-note" value={narration} onChange={(e) => setNarration(e.target.value)} placeholder="Reference note…" />
          </div>
          <Button type="submit" className="w-full">{editingId ? 'Update Balanced Voucher' : 'Post Balanced Voucher'}</Button>
        </form>
      </Modal>
    </div>
  );
}

export function DayBookPage() {
  const { toast } = useToast();
  const [date, setDate] = useState(todayISO());
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    accountingApi
      .getDayBook(date)
      .then((res) => {
        if (active) setRows(res.data || []);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load Day Book', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, toast]);

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Tally · Daily Journal"
        title="Day Book"
        description="Chronological vouchers posted on the selected date."
        actions={<Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" />}
      />
      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          data={rows}
          rowKey={(r) => r.id}
          columns={[
            { id: 'voucherNumber', header: 'Voucher #', cell: (r) => <span className="font-mono text-xs font-bold">{r.voucherNumber}</span> },
            { id: 'voucherType', header: 'Type', cell: (r) => <StatusChip status={r.voucherType} dot={false} /> },
            { id: 'particulars', header: 'Particulars', cell: (r) => `${r.debitLedgerName} → ${r.creditLedgerName}` },
            { id: 'dr', header: 'Debit ₹', align: 'right', cell: (r) => <span className="tnum font-semibold">{formatPaiseINR(r.amountPaise)}</span> },
            { id: 'cr', header: 'Credit ₹', align: 'right', cell: (r) => <span className="tnum font-semibold">{formatPaiseINR(r.amountPaise)}</span> },
          ]}
        />
      </section>
    </div>
  );
}

export function LedgerStatementPage() {
  const canExport = useCanExport();
  const { toast } = useToast();
  const [ledgers, setLedgers] = useState([]);
  const [ledgerId, setLedgerId] = useState('');
  const [range, setRange] = useState(() => getPresetRange('month'));
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    accountingApi
      .listLedgers()
      .then((res) => {
        const list = res.data || [];
        setLedgers(list);
        if (list.length > 0) setLedgerId((cur) => cur || list[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!ledgerId) return;
    let active = true;
    setLoading(true);
    accountingApi
      .getLedgerStatement({ ledgerId, from: range.from, to: range.to })
      .then((res) => {
        if (active) setRows(res.data?.rows || []);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load statement', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ledgerId, range.from, range.to, toast]);

  const selectedLedger = ledgers.find((l) => l.id === ledgerId);

  function handleExportCsv() {
    downloadCsv(
      `bms-ledger-statement-${range.from}-to-${range.to}.csv`,
      rows,
      ['date', 'voucherNumber', 'particulars', 'debitPaise', 'creditPaise', 'balancePaise', 'side']
    );
    toast({ title: `Exported ${rows.length} statement rows to CSV`, variant: 'success' });
  }

  function handlePrint() {
    printTableDocument({
      title: `Ledger Statement — ${selectedLedger?.name || 'Ledger'}`,
      subtitle: `Period ${range.from} to ${range.to}`,
      headers: ['Date', 'Voucher', 'Particulars', 'Debit (₹)', 'Credit (₹)', 'Balance (₹)', 'Side'],
      rows: rows.map((r) => [
        formatDate(r.date),
        r.voucherNumber,
        r.particulars,
        ((r.debitPaise || 0) / 100).toFixed(2),
        ((r.creditPaise || 0) / 100).toFixed(2),
        ((r.balancePaise || 0) / 100).toFixed(2),
        r.side,
      ]),
      numericFrom: 3,
    });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Tally · Account Statement"
        title="Ledger Statement"
        description="Running debit/credit ledger statement from MongoDB."
        actions={
          <div className="flex flex-wrap gap-2">
            <Select value={ledgerId} onValueChange={setLedgerId}>
              <SelectTrigger className="w-[230px]"><SelectValue placeholder="Choose ledger" /></SelectTrigger>
              <SelectContent>
                {ledgers.map((l) => (
                  <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DateRangePicker value={range} onChange={setRange} align="end" />
            {canExport ? <ExportActions onCsv={handleExportCsv} onPrint={handlePrint} /> : null}
          </div>
        }
      />
      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          pagination={false}
          data={rows}
          rowKey={(r) => r.id}
          columns={[
            { id: 'date', header: 'Date', cell: (r) => formatDate(r.date) },
            { id: 'voucherNumber', header: 'Ref / Voucher', cell: (r) => <span className="font-mono text-xs font-bold">{r.voucherNumber}</span> },
            { id: 'particulars', header: 'Particulars', cell: (r) => r.particulars },
            { id: 'debitPaise', header: 'Debit', align: 'right', cell: (r) => (r.debitPaise ? <span className="tnum">{formatPaiseINR(r.debitPaise)}</span> : '—') },
            { id: 'creditPaise', header: 'Credit', align: 'right', cell: (r) => (r.creditPaise ? <span className="tnum">{formatPaiseINR(r.creditPaise)}</span> : '—') },
            { id: 'balancePaise', header: 'Closing Balance', align: 'right', cell: (r) => <span className="tnum font-bold text-ink">{formatPaiseINR(r.balancePaise)} {r.side}</span> },
          ]}
        />
      </section>
    </div>
  );
}

export function TrialBalancePage() {
  const canExport = useCanExport();
  const { toast } = useToast();
  const [tb, setTb] = useState({ ledgers: [], debitTotalPaise: 0, creditTotalPaise: 0, differencePaise: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    accountingApi
      .getTrialBalance()
      .then((res) => {
        if (active && res.data) setTb(res.data);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load trial balance', variant: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  function handleExportCsv() {
    downloadCsv('bms-trial-balance.csv', tb.ledgers, [
      'name',
      'accountGroup',
      'currentBalancePaise',
      'balanceSide',
    ]);
    toast({ title: `Exported ${tb.ledgers.length} ledger rows to CSV`, variant: 'success' });
  }

  function handlePrint() {
    printTableDocument({
      title: 'Trial Balance',
      subtitle: `Debit ${formatPaiseINR(tb.debitTotalPaise)} · Credit ${formatPaiseINR(tb.creditTotalPaise)} · Difference ${formatPaiseINR(tb.differencePaise)}`,
      headers: ['Ledger', 'Group', 'Debit Balance (₹)', 'Credit Balance (₹)'],
      rows: tb.ledgers.map((r) => [
        r.name,
        r.accountGroup,
        r.balanceSide === 'Dr' && r.currentBalancePaise > 0 ? (r.currentBalancePaise / 100).toFixed(2) : '—',
        r.balanceSide === 'Cr' && r.currentBalancePaise > 0 ? (r.currentBalancePaise / 100).toFixed(2) : '—',
      ]),
      numericFrom: 2,
    });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Tally · Verification"
        title="Trial Balance"
        description="Debit and credit closing balances across all ledgers."
        actions={
          <>
            <StatusChip
              status={`Difference ${formatPaiseINR(tb.differencePaise)}`}
              tone={tb.differencePaise === 0 ? 'success' : 'warning'}
            />
            {canExport ? <ExportActions onCsv={handleExportCsv} onPrint={handlePrint} /> : null}
          </>
        }
      />
      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          pagination={false}
          data={tb.ledgers}
          rowKey={(r) => r.id}
          columns={[
            { id: 'name', header: 'Ledger', cell: (r) => <span className="font-semibold text-ink">{r.name}</span> },
            { id: 'accountGroup', header: 'Group', cell: (r) => r.accountGroup },
            { id: 'dr', header: 'Debit Balance', align: 'right', cell: (r) => (r.balanceSide === 'Dr' && r.currentBalancePaise > 0 ? <span className="tnum font-semibold">{formatPaiseINR(r.currentBalancePaise)}</span> : '—') },
            { id: 'cr', header: 'Credit Balance', align: 'right', cell: (r) => (r.balanceSide === 'Cr' && r.currentBalancePaise > 0 ? <span className="tnum font-semibold">{formatPaiseINR(r.currentBalancePaise)}</span> : '—') },
          ]}
        />
      </section>
    </div>
  );
}

export function BalanceSheetPage() {
  const canExport = useCanExport();
  const { toast } = useToast();
  const [bs, setBs] = useState(null);

  useEffect(() => {
    let active = true;
    accountingApi
      .getBalanceSheet()
      .then((res) => {
        if (active) setBs(res.data || null);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load Balance Sheet', variant: 'error' });
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const liab = bs?.liabilities || { capitalPaise: 0, creditorsPaise: 0, currentProfitPaise: 0, totalPaise: 0 };
  const assets = bs?.assets || { closingStockPaise: 0, cashAndBankPaise: 0, debtorsPaise: 0, totalPaise: 0 };

  const exportRows = [
    { section: 'Capital & Liabilities', label: 'Owner Capital Account', amount: liab.capitalPaise },
    { section: 'Capital & Liabilities', label: 'Sundry Creditors (Suppliers)', amount: liab.creditorsPaise },
    { section: 'Capital & Liabilities', label: 'Current Period Net Profit', amount: liab.currentProfitPaise },
    { section: 'Capital & Liabilities', label: 'Total', amount: liab.totalPaise },
    { section: 'Assets', label: 'Closing Stock Valuation', amount: assets.closingStockPaise },
    { section: 'Assets', label: 'Cash & Bank Balances', amount: assets.cashAndBankPaise },
    { section: 'Assets', label: 'Sundry Debtors (Receivables)', amount: assets.debtorsPaise },
    { section: 'Assets', label: 'Total', amount: assets.totalPaise },
  ];

  function handleExportCsv() {
    downloadCsv('bms-balance-sheet.csv', exportRows, ['section', 'label', 'amount']);
    toast({ title: 'Balance Sheet exported to CSV', variant: 'success' });
  }

  function handlePrint() {
    printTableDocument({
      title: 'Balance Sheet',
      subtitle: `As on ${todayISO()}`,
      headers: ['Section', 'Particulars', 'Amount (₹)'],
      rows: exportRows.map((r) => [r.section, r.label, (r.amount / 100).toFixed(2)]),
      numericFrom: 2,
    });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Tally · Financial Statement"
        title="Balance Sheet"
        description="Live liabilities, capital, and current assets computed from ledgers and inventory."
        actions={canExport ? <ExportActions onCsv={handleExportCsv} onPrint={handlePrint} /> : null}
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="card-surface p-5">
          <h2 className="font-display text-base font-bold text-ink">Capital &amp; Liabilities</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between border-b border-line pb-2"><dt>Owner Capital Account</dt><dd className="tnum font-bold">{formatPaiseINR(liab.capitalPaise)}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt>Sundry Creditors (Suppliers)</dt><dd className="tnum font-bold">{formatPaiseINR(liab.creditorsPaise)}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt>Current Period Net Profit</dt><dd className="tnum font-bold text-brand-700">{formatPaiseINR(liab.currentProfitPaise)}</dd></div>
            <div className="flex justify-between pt-1 font-bold text-ink"><dt>Total</dt><dd className="tnum">{formatPaiseINR(liab.totalPaise)}</dd></div>
          </dl>
        </section>
        <section className="card-surface p-5">
          <h2 className="font-display text-base font-bold text-ink">Assets</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between border-b border-line pb-2"><dt>Closing Stock Valuation</dt><dd className="tnum font-bold">{formatPaiseINR(assets.closingStockPaise)}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt>Cash &amp; Bank Balances</dt><dd className="tnum font-bold">{formatPaiseINR(assets.cashAndBankPaise)}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt>Sundry Debtors (Receivables)</dt><dd className="tnum font-bold">{formatPaiseINR(assets.debtorsPaise)}</dd></div>
            <div className="flex justify-between pt-1 font-bold text-ink"><dt>Total</dt><dd className="tnum">{formatPaiseINR(assets.totalPaise)}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  );
}

export function ProfitLossPage() {
  const canExport = useCanExport();
  const { toast } = useToast();
  const [pnl, setPnl] = useState({
    salesPaise: 0,
    purchasesPaise: 0,
    closingStockPaise: 0,
    grossProfitPaise: 0,
    indirectIncomePaise: 0,
    indirectExpensesPaise: 0,
    netProfitPaise: 0,
  });

  useEffect(() => {
    let active = true;
    accountingApi
      .getProfitAndLoss()
      .then((res) => {
        if (active && res.data) setPnl(res.data);
      })
      .catch((err) => {
        if (active) toast({ title: err.message || 'Failed to load P&L statement', variant: 'error' });
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const exportRows = [
    { label: 'Sales Accounts', amount: pnl.salesPaise },
    { label: 'Add: Closing Stock Valuation', amount: pnl.closingStockPaise },
    { label: 'Less: Purchase Accounts', amount: -pnl.purchasesPaise },
    { label: 'Gross Profit', amount: pnl.grossProfitPaise },
    { label: 'Less: Indirect Expenses', amount: -pnl.indirectExpensesPaise },
    { label: 'Net Profit Carried Forward', amount: pnl.netProfitPaise },
  ];

  function handleExportCsv() {
    downloadCsv('bms-profit-and-loss.csv', exportRows, ['label', 'amount']);
    toast({ title: 'Profit & Loss exported to CSV', variant: 'success' });
  }

  function handlePrint() {
    printTableDocument({
      title: 'Profit and Loss Statement',
      subtitle: `As on ${todayISO()}`,
      headers: ['Particulars', 'Amount (₹)'],
      rows: exportRows.map((r) => [r.label, (r.amount / 100).toFixed(2)]),
      numericFrom: 1,
    });
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Tally · Financial Statement"
        title="Profit and Loss"
        description="Live Trading Account and Indirect Expense statement."
        actions={canExport ? <ExportActions onCsv={handleExportCsv} onPrint={handlePrint} /> : null}
      />
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Gross Sales" value={formatPaiseINR(pnl.salesPaise)} icon={BookOpen} tone="brand" />
        <KpiCard title="Purchases" value={formatPaiseINR(pnl.purchasesPaise)} icon={NotebookPen} tone="sand" />
        <KpiCard title="Indirect Expenses" value={formatPaiseINR(pnl.indirectExpensesPaise)} icon={ScrollText} tone="clay" />
        <KpiCard title="Net Profit" value={formatPaiseINR(pnl.netProfitPaise)} icon={Wallet} tone="brand" />
      </section>
      <section className="card-surface p-6">
        <h2 className="font-display text-base font-bold text-ink">Trading &amp; P&amp;L Statement</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between border-b border-line pb-2"><dt>Sales Accounts</dt><dd className="tnum font-semibold">{formatPaiseINR(pnl.salesPaise)}</dd></div>
          <div className="flex justify-between border-b border-line pb-2"><dt>Add: Closing Stock Valuation</dt><dd className="tnum font-semibold">{formatPaiseINR(pnl.closingStockPaise)}</dd></div>
          <div className="flex justify-between border-b border-line pb-2"><dt>Less: Purchase Accounts</dt><dd className="tnum font-semibold">− {formatPaiseINR(pnl.purchasesPaise)}</dd></div>
          <div className="flex justify-between border-b border-line pb-2 font-bold"><dt>Gross Profit</dt><dd className="tnum text-brand-700">{formatPaiseINR(pnl.grossProfitPaise)}</dd></div>
          <div className="flex justify-between border-b border-line pb-2"><dt>Less: Indirect Expenses</dt><dd className="tnum">− {formatPaiseINR(pnl.indirectExpensesPaise)}</dd></div>
          <div className="flex justify-between pt-2 text-base font-bold text-ink"><dt>Net Profit Carried Forward</dt><dd className="tnum text-brand-700">{formatPaiseINR(pnl.netProfitPaise)}</dd></div>
        </dl>
      </section>
    </div>
  );
}
