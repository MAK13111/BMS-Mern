import eventBus from '../../core/eventBus.js';
import {
  autoVoucherNotEditable,
  ledgerAlreadyExists,
  ledgerInUse,
  ledgerNotFound,
  ledgerSystemProtected,
  unbalancedVoucher,
  voucherNotFound,
} from './accounting.errors.js';
import { Ledger, Voucher } from './accounting.model.js';

const SYSTEM_LEDGERS = [
  { name: 'Cash-in-Hand Counter', accountGroup: 'Cash-in-Hand', openingBalanceType: 'Dr' },
  { name: 'Bank / UPI Account', accountGroup: 'Bank Accounts', openingBalanceType: 'Dr' },
  { name: 'Retail Sales A/c', accountGroup: 'Sales Accounts', openingBalanceType: 'Cr' },
  { name: 'Purchase Stock A/c', accountGroup: 'Purchase Accounts', openingBalanceType: 'Dr' },
  { name: 'Sundry Debtors (Customers)', accountGroup: 'Sundry Debtors', openingBalanceType: 'Dr' },
  { name: 'Sundry Creditors (Suppliers)', accountGroup: 'Sundry Creditors', openingBalanceType: 'Cr' },
  { name: 'Owner Capital A/c', accountGroup: 'Capital Account', openingBalanceType: 'Cr' },
  { name: 'Shop Rent & Expenses', accountGroup: 'Indirect Expenses', openingBalanceType: 'Dr' },
];

export function createAccountingService(LedgerModel = Ledger, VoucherModel = Voucher) {
  let stockValueProvider = async () => 0;

  function emitAccountingAudit(actor, actionCategory, targetEntity, targetId, summary) {
    eventBus.emitSafe('audit:record', {
      actorUserId: actor?.id,
      actorUsernameSnapshot: actor?.username || 'System',
      actionCategory,
      targetEntity,
      targetId: String(targetId),
      summary,
    });
  }

  function registerStockValueProvider(fn) {
    if (typeof fn === 'function') stockValueProvider = fn;
  }

  async function ensureSystemLedgers() {
    const existing = await LedgerModel.find({ isSystem: true });
    if (existing.length >= SYSTEM_LEDGERS.length) return;
    for (const def of SYSTEM_LEDGERS) {
      await LedgerModel.findOneAndUpdate(
        { nameNormalized: def.name.toLowerCase() },
        {
          $setOnInsert: {
            name: def.name,
            nameNormalized: def.name.toLowerCase(),
            accountGroup: def.accountGroup,
            openingBalancePaise: 0,
            openingBalanceType: def.openingBalanceType,
            isSystem: true,
            isDeleted: false,
            schemaVersion: 1,
          },
        },
        { upsert: true, new: true }
      );
    }
  }

  async function computeAllLedgerBalances() {
    await ensureSystemLedgers();
    const [ledgers, vouchers] = await Promise.all([
      LedgerModel.find({ isDeleted: false }).sort({ accountGroup: 1, name: 1 }),
      VoucherModel.find({ isDeleted: false }),
    ]);

    const movements = new Map();
    for (const v of vouchers) {
      for (const e of v.entries || []) {
        const key = String(e.ledgerId);
        const cur = movements.get(key) || { dr: 0, cr: 0 };
        cur.dr += e.debitPaise || 0;
        cur.cr += e.creditPaise || 0;
        movements.set(key, cur);
      }
    }

    return ledgers.map((l) => {
      const m = movements.get(String(l._id)) || { dr: 0, cr: 0 };
      const openSigned =
        l.openingBalanceType === 'Dr' ? l.openingBalancePaise : -l.openingBalancePaise;
      const netSigned = openSigned + m.dr - m.cr;
      return {
        id: String(l._id),
        name: l.name,
        accountGroup: l.accountGroup,
        openingBalancePaise: l.openingBalancePaise,
        openingBalanceType: l.openingBalanceType,
        contactNumber: l.contactNumber || '',
        address: l.address || '',
        gstNumber: l.gstNumber || '',
        currentBalancePaise: Math.abs(netSigned),
        balanceSide: netSigned >= 0 ? 'Dr' : 'Cr',
        isSystem: l.isSystem,
      };
    });
  }

  async function listLedgers() {
    return computeAllLedgerBalances();
  }

  async function createLedger(payload, actor = null) {
    const nameNormalized = payload.name.trim().toLowerCase();
    const dup = await LedgerModel.findOne({ nameNormalized });
    if (dup) throw ledgerAlreadyExists(payload.name);

    const doc = await LedgerModel.create({
      name: payload.name.trim(),
      nameNormalized,
      accountGroup: payload.accountGroup,
      openingBalancePaise: payload.openingBalancePaise || 0,
      openingBalanceType: payload.openingBalanceType || 'Dr',
      contactNumber: payload.contactNumber || '',
      address: payload.address || '',
      gstNumber: payload.gstNumber || '',
      isSystem: false,
      isDeleted: false,
    });
    emitAccountingAudit(actor, 'LEDGER_CREATE', 'Ledger', doc._id, `Created ledger "${doc.name}"`);
    return {
      id: String(doc._id),
      name: doc.name,
      accountGroup: doc.accountGroup,
      openingBalancePaise: doc.openingBalancePaise,
      openingBalanceType: doc.openingBalanceType,
      contactNumber: doc.contactNumber || '',
      address: doc.address || '',
      gstNumber: doc.gstNumber || '',
      currentBalancePaise: doc.openingBalancePaise,
      balanceSide: doc.openingBalanceType,
      isSystem: false,
    };
  }

  /**
   * Updates a ledger's group, opening balance, contact, and tax details (FR-20, FR-25).
   */
  async function updateLedger(id, payload, actor = null) {
    const doc = await LedgerModel.findOne({ _id: id, isDeleted: false });
    if (!doc) throw ledgerNotFound();

    const nextName = payload.name !== undefined ? payload.name.trim() : doc.name;
    const nextGroup = payload.accountGroup || doc.accountGroup;
    if (doc.isSystem && (nextName !== doc.name || nextGroup !== doc.accountGroup)) {
      throw ledgerSystemProtected();
    }

    const nameNormalized = nextName.toLowerCase();
    if (nameNormalized !== doc.nameNormalized) {
      const dup = await LedgerModel.findOne({
        nameNormalized,
        _id: { $ne: doc._id },
      });
      if (dup) throw ledgerAlreadyExists(nextName);
    }

    const updated = await LedgerModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      {
        $set: {
          name: nextName,
          nameNormalized,
          accountGroup: nextGroup,
          openingBalancePaise:
            payload.openingBalancePaise !== undefined
              ? payload.openingBalancePaise
              : doc.openingBalancePaise,
          openingBalanceType: payload.openingBalanceType || doc.openingBalanceType,
          contactNumber:
            payload.contactNumber !== undefined ? payload.contactNumber : doc.contactNumber || '',
          address: payload.address !== undefined ? payload.address : doc.address || '',
          gstNumber: payload.gstNumber !== undefined ? payload.gstNumber : doc.gstNumber || '',
        },
      },
      { new: true }
    );

    emitAccountingAudit(actor, 'LEDGER_UPDATE', 'Ledger', updated._id, `Updated ledger "${updated.name}"`);
    const balances = await computeAllLedgerBalances();
    return balances.find((l) => l.id === String(updated._id)) || {
      id: String(updated._id),
      name: updated.name,
      accountGroup: updated.accountGroup,
      openingBalancePaise: updated.openingBalancePaise,
      openingBalanceType: updated.openingBalanceType,
      contactNumber: updated.contactNumber || '',
      address: updated.address || '',
      gstNumber: updated.gstNumber || '',
      currentBalancePaise: updated.openingBalancePaise,
      balanceSide: updated.openingBalanceType,
      isSystem: updated.isSystem,
    };
  }

  /**
   * Soft-deletes a non-system ledger that has no posted vouchers (FR-20, FR-23).
   */
  async function deleteLedger(id, actor = null) {
    const doc = await LedgerModel.findOne({ _id: id, isDeleted: false });
    if (!doc) throw ledgerNotFound();
    if (doc.isSystem) throw ledgerSystemProtected();

    const posted = await VoucherModel.countDocuments({
      isDeleted: false,
      'entries.ledgerId': doc._id,
    });
    if (posted > 0) throw ledgerInUse();

    await LedgerModel.findOneAndUpdate(
      { _id: id },
      {
        $set: {
          isDeleted: true,
          nameNormalized: `${doc.nameNormalized}__deleted_${Date.now()}`,
        },
      },
      { new: true }
    );
    emitAccountingAudit(actor, 'LEDGER_DELETE', 'Ledger', doc._id, `Deleted ledger "${doc.name}"`);
    return { id: String(doc._id), deleted: true };
  }

  async function nextVoucherNumber(prefix = 'VCH') {
    const count = await VoucherModel.countDocuments({});
    return `${prefix}-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
  }

  function formatVoucherDto(v) {
    const drEntry = (v.entries || []).find((e) => e.debitPaise > 0) || {};
    const crEntry = (v.entries || []).find((e) => e.creditPaise > 0) || {};
    const amountPaise = (v.entries || []).reduce((s, e) => s + (e.debitPaise || 0), 0);
    return {
      id: String(v._id),
      voucherNumber: v.voucherNumber,
      voucherType: v.voucherType,
      voucherDate: v.voucherDate,
      isAutoGenerated: Boolean(v.isAutoGenerated),
      sourceFeature: v.sourceFeature || null,
      sourceBillId: v.sourceBillId ? String(v.sourceBillId) : null,
      debitLedgerId: drEntry.ledgerId ? String(drEntry.ledgerId) : null,
      creditLedgerId: crEntry.ledgerId ? String(crEntry.ledgerId) : null,
      debitLedgerName: drEntry.ledgerNameSnapshot || '—',
      creditLedgerName: crEntry.ledgerNameSnapshot || '—',
      amountPaise,
      narration: v.narration || '',
      entries: v.entries,
    };
  }

  async function createVoucher(payload, actor = null) {
    await ensureSystemLedgers();
    const [drLedger, crLedger] = await Promise.all([
      LedgerModel.findOne({ _id: payload.debitLedgerId, isDeleted: false }),
      LedgerModel.findOne({ _id: payload.creditLedgerId, isDeleted: false }),
    ]);
    if (!drLedger || !crLedger) throw ledgerNotFound();
    if (!payload.amountPaise || payload.amountPaise <= 0 || String(drLedger._id) === String(crLedger._id)) {
      throw unbalancedVoucher();
    }

    const voucherNumber = await nextVoucherNumber('VCH');
    const doc = await VoucherModel.create({
      voucherNumber,
      voucherType: payload.voucherType,
      voucherDate: payload.voucherDate || new Date(),
      isAutoGenerated: false,
      narration: payload.narration || `${payload.voucherType} voucher`,
      entries: [
        {
          ledgerId: drLedger._id,
          ledgerNameSnapshot: drLedger.name,
          debitPaise: payload.amountPaise,
          creditPaise: 0,
        },
        {
          ledgerId: crLedger._id,
          ledgerNameSnapshot: crLedger.name,
          debitPaise: 0,
          creditPaise: payload.amountPaise,
        },
      ],
      createdBy: actor?.id || null,
    });
    emitAccountingAudit(
      actor,
      'VOUCHER_CREATE',
      'Voucher',
      doc._id,
      `Created ${doc.voucherType} voucher ${doc.voucherNumber}`
    );
    return formatVoucherDto(doc);
  }

  /**
   * Edits a manual Payment / Receipt / Contra / Journal voucher while keeping it balanced (FR-20).
   */
  async function updateVoucher(id, payload, actor = null) {
    const existing = await VoucherModel.findOne({ _id: id, isDeleted: false });
    if (!existing) throw voucherNotFound();
    if (existing.isAutoGenerated) throw autoVoucherNotEditable();

    await ensureSystemLedgers();
    const [drLedger, crLedger] = await Promise.all([
      LedgerModel.findOne({ _id: payload.debitLedgerId, isDeleted: false }),
      LedgerModel.findOne({ _id: payload.creditLedgerId, isDeleted: false }),
    ]);
    if (!drLedger || !crLedger) throw ledgerNotFound();
    if (
      !payload.amountPaise ||
      payload.amountPaise <= 0 ||
      String(drLedger._id) === String(crLedger._id)
    ) {
      throw unbalancedVoucher();
    }

    const updated = await VoucherModel.findOneAndUpdate(
      { _id: id, isDeleted: false },
      {
        $set: {
          voucherType: payload.voucherType || existing.voucherType,
          voucherDate: payload.voucherDate || existing.voucherDate || new Date(),
          narration: payload.narration || `${payload.voucherType || existing.voucherType} voucher`,
          entries: [
            {
              ledgerId: drLedger._id,
              ledgerNameSnapshot: drLedger.name,
              debitPaise: payload.amountPaise,
              creditPaise: 0,
            },
            {
              ledgerId: crLedger._id,
              ledgerNameSnapshot: crLedger.name,
              debitPaise: 0,
              creditPaise: payload.amountPaise,
            },
          ],
        },
      },
      { new: true }
    );
    emitAccountingAudit(
      actor,
      'VOUCHER_UPDATE',
      'Voucher',
      updated._id,
      `Edited ${updated.voucherType} voucher ${updated.voucherNumber}`
    );
    return formatVoucherDto(updated);
  }

  /**
   * Builds balanced auto-voucher entries for a sale. Credited sales split any upfront cash
   * from Sundry Debtors so the debtor ledger matches the receivable balance (Rule 12).
   */
  function buildSaleVoucherEntries(bill, { salesLedger, cashLedger, bankLedger, debtorLedger }) {
    const net = Number(bill.netPayablePaise || 0);
    if (bill.paymentCategory === 'Credited') {
      const upfront = Math.max(0, Math.min(net, Number(bill.upfrontPaidPaise || 0)));
      return buildEntries([
        { ledger: debtorLedger, debitPaise: net - upfront },
        { ledger: cashLedger, debitPaise: upfront },
        { ledger: salesLedger, creditPaise: net },
      ]);
    }
    const debitLedger = bill.paymentMode === 'Online' ? bankLedger : cashLedger;
    return buildEntries([
      { ledger: debitLedger, debitPaise: net },
      { ledger: salesLedger, creditPaise: net },
    ]);
  }

  async function recordAutoSaleVoucher(bill, actorId = null) {
    if (!bill || !bill.netPayablePaise || bill.netPayablePaise <= 0) return null;
    await ensureSystemLedgers();
    const dup = await VoucherModel.findOne({ sourceFeature: 'sales', sourceBillId: String(bill.id) });
    if (dup) return formatVoucherDto(dup);

    const salesLedger = await LedgerModel.findOne({ nameNormalized: 'retail sales a/c' });
    const cashLedger = await LedgerModel.findOne({ nameNormalized: 'cash-in-hand counter' });
    const bankLedger = await LedgerModel.findOne({ nameNormalized: 'bank / upi account' });
    const debtorLedger = await LedgerModel.findOne({ nameNormalized: 'sundry debtors (customers)' });
    if (!salesLedger || !cashLedger || !bankLedger || !debtorLedger) return null;

    const entries = buildSaleVoucherEntries(bill, {
      salesLedger,
      cashLedger,
      bankLedger,
      debtorLedger,
    });

    const doc = await VoucherModel.create({
      voucherNumber: await nextVoucherNumber('SV'),
      voucherType: 'Sales',
      voucherDate: bill.billDate || new Date(),
      isAutoGenerated: true,
      sourceFeature: 'sales',
      sourceBillId: String(bill.id),
      narration: `Auto POS Sale #${bill.billNumber}`,
      entries,
      createdBy: actorId,
    });
    return formatVoucherDto(doc);
  }

  async function recordAutoPurchaseVoucher(bill, actorId = null) {
    if (!bill || !bill.netPayablePaise || bill.netPayablePaise <= 0) return null;
    await ensureSystemLedgers();
    const dup = await VoucherModel.findOne({ sourceFeature: 'purchases', sourceBillId: String(bill.id) });
    if (dup) return formatVoucherDto(dup);

    const purchaseLedger = await LedgerModel.findOne({ nameNormalized: 'purchase stock a/c' });
    const cashLedger = await LedgerModel.findOne({ nameNormalized: 'cash-in-hand counter' });
    const creditorLedger = await LedgerModel.findOne({ nameNormalized: 'sundry creditors (suppliers)' });
    if (!purchaseLedger || !cashLedger || !creditorLedger) return null;

    const net = Number(bill.netPayablePaise || 0);
    const isCredited = bill.paymentType === 'Credited';
    const upfront = isCredited ? Math.max(0, Math.min(net, Number(bill.upfrontPaidPaise || 0))) : 0;
    const entries = buildEntries([
      { ledger: purchaseLedger, debitPaise: net },
      { ledger: creditorLedger, creditPaise: isCredited ? net - upfront : 0 },
      { ledger: cashLedger, creditPaise: isCredited ? upfront : net },
    ]);
    const doc = await VoucherModel.create({
      voucherNumber: await nextVoucherNumber('PV'),
      voucherType: 'Purchase',
      voucherDate: bill.billDate || new Date(),
      isAutoGenerated: true,
      sourceFeature: 'purchases',
      sourceBillId: String(bill.id),
      narration: `Auto Purchase #${bill.billNumber}`,
      entries,
      createdBy: actorId,
    });
    return formatVoucherDto(doc);
  }

  async function recordAutoBorrowPaymentVoucher(payment, account, actorId = null) {
    if (!payment || !account || payment.amountPaise <= 0) return null;
    await ensureSystemLedgers();
    const cashLedger = await LedgerModel.findOne({ nameNormalized: 'cash-in-hand counter' });
    const bankLedger = await LedgerModel.findOne({ nameNormalized: 'bank / upi account' });
    const debtorLedger = await LedgerModel.findOne({ nameNormalized: 'sundry debtors (customers)' });
    const creditorLedger = await LedgerModel.findOne({ nameNormalized: 'sundry creditors (suppliers)' });
    if (!cashLedger || !bankLedger || !debtorLedger || !creditorLedger) return null;

    const settleAccount = payment.paymentMode === 'Cash' ? cashLedger : bankLedger;
    const isReceivable = account.accountType === 'RECEIVABLE';

    const doc = await VoucherModel.create({
      voucherNumber: await nextVoucherNumber(isReceivable ? 'RC' : 'PM'),
      voucherType: isReceivable ? 'Receipt' : 'Payment',
      voucherDate: payment.paymentDate || new Date(),
      isAutoGenerated: true,
      sourceFeature: 'borrow',
      sourceBillId: String(payment.id),
      narration: `${isReceivable ? 'Customer receipt' : 'Supplier payment'} for #${account.billNumber}`,
      entries: isReceivable
        ? [
            { ledgerId: settleAccount._id, ledgerNameSnapshot: settleAccount.name, debitPaise: payment.amountPaise, creditPaise: 0 },
            { ledgerId: debtorLedger._id, ledgerNameSnapshot: debtorLedger.name, debitPaise: 0, creditPaise: payment.amountPaise },
          ]
        : [
            { ledgerId: creditorLedger._id, ledgerNameSnapshot: creditorLedger.name, debitPaise: payment.amountPaise, creditPaise: 0 },
            { ledgerId: settleAccount._id, ledgerNameSnapshot: settleAccount.name, debitPaise: 0, creditPaise: payment.amountPaise },
          ],
      createdBy: actorId,
    });
    return formatVoucherDto(doc);
  }

  function buildEntries(pairs) {
    return pairs
      .filter((p) => (p.debitPaise || 0) > 0 || (p.creditPaise || 0) > 0)
      .map((p) => ({
        ledgerId: p.ledger._id,
        ledgerNameSnapshot: p.ledger.name,
        debitPaise: p.debitPaise || 0,
        creditPaise: p.creditPaise || 0,
      }));
  }

  function isBalancedEntries(entries) {
    if (!Array.isArray(entries) || entries.length < 2) return false;
    const totalDr = entries.reduce((s, e) => s + (e.debitPaise || 0), 0);
    const totalCr = entries.reduce((s, e) => s + (e.creditPaise || 0), 0);
    return totalDr > 0 && totalDr === totalCr;
  }

  async function createAutoVoucher({
    prefix,
    voucherType,
    voucherDate,
    narration,
    sourceFeature,
    sourceBillId,
    entries,
    actorId = null,
  }) {
    if (!isBalancedEntries(entries)) return null;
    const doc = await VoucherModel.create({
      voucherNumber: await nextVoucherNumber(prefix),
      voucherType,
      voucherDate: voucherDate || new Date(),
      isAutoGenerated: true,
      sourceFeature,
      sourceBillId,
      narration,
      entries,
      createdBy: actorId,
    });
    return formatVoucherDto(doc);
  }

  async function recordAutoSalesReturnVoucher(returnBill, actorId = null) {
    if (!returnBill || !returnBill.totalAmountPaise || returnBill.totalAmountPaise <= 0) return null;
    await ensureSystemLedgers();
    const dup = await VoucherModel.findOne({
      sourceFeature: 'returns',
      sourceBillId: String(returnBill.id),
    });
    if (dup) return formatVoucherDto(dup);

    const [salesLedger, cashLedger, debtorLedger] = await Promise.all([
      LedgerModel.findOne({ nameNormalized: 'retail sales a/c' }),
      LedgerModel.findOne({ nameNormalized: 'cash-in-hand counter' }),
      LedgerModel.findOne({ nameNormalized: 'sundry debtors (customers)' }),
    ]);
    if (!salesLedger || !cashLedger) return null;
    // Credited-bill returns reduce Sundry Debtors; cash-bill returns refund Cash-in-Hand (Rule 12).
    const creditLedger = returnBill.isCreditReturn ? debtorLedger : cashLedger;
    if (!creditLedger) return null;

    const entries = buildEntries([
      { ledger: salesLedger, debitPaise: returnBill.totalAmountPaise },
      { ledger: creditLedger, creditPaise: returnBill.totalAmountPaise },
    ]);
    return createAutoVoucher({
      prefix: 'SR',
      voucherType: 'Sales',
      voucherDate: returnBill.returnDate || new Date(),
      narration: `Auto Sales Return #${returnBill.returnNumber}`,
      sourceFeature: 'returns',
      sourceBillId: String(returnBill.id),
      entries,
      actorId,
    });
  }

  async function recordAutoPurchaseReturnVoucher(returnBill, actorId = null) {
    if (!returnBill || !returnBill.totalAmountPaise || returnBill.totalAmountPaise <= 0) return null;
    await ensureSystemLedgers();
    const dup = await VoucherModel.findOne({
      sourceFeature: 'returns',
      sourceBillId: String(returnBill.id),
    });
    if (dup) return formatVoucherDto(dup);

    const [creditorLedger, purchaseLedger] = await Promise.all([
      LedgerModel.findOne({ nameNormalized: 'sundry creditors (suppliers)' }),
      LedgerModel.findOne({ nameNormalized: 'purchase stock a/c' }),
    ]);
    if (!creditorLedger || !purchaseLedger) return null;

    const entries = buildEntries([
      { ledger: creditorLedger, debitPaise: returnBill.totalAmountPaise },
      { ledger: purchaseLedger, creditPaise: returnBill.totalAmountPaise },
    ]);
    return createAutoVoucher({
      prefix: 'PR',
      voucherType: 'Purchase',
      voucherDate: returnBill.returnDate || new Date(),
      narration: `Auto Purchase Return #${returnBill.returnNumber}`,
      sourceFeature: 'returns',
      sourceBillId: String(returnBill.id),
      entries,
      actorId,
    });
  }

  async function recordAutoExchangeVoucher(exchangeBill, actorId = null) {
    if (!exchangeBill) return null;
    const net = Number(exchangeBill.netDifferencePaise || 0);
    if (net === 0) return null;
    await ensureSystemLedgers();
    const dup = await VoucherModel.findOne({
      sourceFeature: 'exchanges',
      sourceBillId: String(exchangeBill.id),
    });
    if (dup) return formatVoucherDto(dup);

    const [salesLedger, cashLedger] = await Promise.all([
      LedgerModel.findOne({ nameNormalized: 'retail sales a/c' }),
      LedgerModel.findOne({ nameNormalized: 'cash-in-hand counter' }),
    ]);
    if (!salesLedger || !cashLedger) return null;

    const absNet = Math.abs(net);
    const entries =
      net > 0
        ? buildEntries([
            { ledger: cashLedger, debitPaise: absNet },
            { ledger: salesLedger, creditPaise: absNet },
          ])
        : buildEntries([
            { ledger: salesLedger, debitPaise: absNet },
            { ledger: cashLedger, creditPaise: absNet },
          ]);
    return createAutoVoucher({
      prefix: 'EX',
      voucherType: 'Sales',
      voucherDate: exchangeBill.exchangeDate || new Date(),
      narration: `Auto Exchange #${exchangeBill.exchangeNumber} (${net > 0 ? 'payable by customer' : 'refund/credit'})`,
      sourceFeature: 'exchanges',
      sourceBillId: String(exchangeBill.id),
      entries,
      actorId,
    });
  }

  /**
   * Re-syncs the auto Sales voucher after a Sale Bill edit so totals stay consistent (FR-12, Rule 12).
   */
  async function syncSaleVoucher(bill, actorId = null) {
    if (!bill) return null;
    await ensureSystemLedgers();
    const existing = await VoucherModel.findOne({
      sourceFeature: 'sales',
      sourceBillId: String(bill.id),
      isDeleted: false,
    });
    const net = Number(bill.netPayablePaise || 0);
    if (net <= 0) {
      if (existing) {
        await VoucherModel.findOneAndUpdate(
          { _id: existing._id },
          { $set: { isDeleted: true } },
          { new: true }
        );
      }
      return null;
    }

    const [salesLedger, cashLedger, bankLedger, debtorLedger] = await Promise.all([
      LedgerModel.findOne({ nameNormalized: 'retail sales a/c' }),
      LedgerModel.findOne({ nameNormalized: 'cash-in-hand counter' }),
      LedgerModel.findOne({ nameNormalized: 'bank / upi account' }),
      LedgerModel.findOne({ nameNormalized: 'sundry debtors (customers)' }),
    ]);
    if (!salesLedger || !cashLedger || !bankLedger || !debtorLedger) return null;

    const entries = buildSaleVoucherEntries(bill, {
      salesLedger,
      cashLedger,
      bankLedger,
      debtorLedger,
    });

    if (existing) {
      const updated = await VoucherModel.findOneAndUpdate(
        { _id: existing._id },
        {
          $set: {
            voucherDate: bill.billDate || existing.voucherDate,
            narration: `Auto POS Sale #${bill.billNumber}`,
            entries,
          },
        },
        { new: true }
      );
      return formatVoucherDto(updated);
    }
    return createAutoVoucher({
      prefix: 'SV',
      voucherType: 'Sales',
      voucherDate: bill.billDate || new Date(),
      narration: `Auto POS Sale #${bill.billNumber}`,
      sourceFeature: 'sales',
      sourceBillId: String(bill.id),
      entries,
      actorId,
    });
  }

  /**
   * Reverses the auto Purchase voucher when an eligible purchase bill is deleted (FR-07, Rule 12).
   */
  async function reversePurchaseVoucher(bill) {
    if (!bill) return null;
    const existing = await VoucherModel.findOne({
      sourceFeature: 'purchases',
      sourceBillId: String(bill.id),
      isDeleted: false,
    });
    if (!existing) return null;
    const updated = await VoucherModel.findOneAndUpdate(
      { _id: existing._id },
      { $set: { isDeleted: true } },
      { new: true }
    );
    return formatVoucherDto(updated);
  }

  async function listVouchers({ type = '' } = {}) {
    await ensureSystemLedgers();
    const query = { isDeleted: false };
    if (type) query.voucherType = type;
    const docs = await VoucherModel.find(query).sort({ voucherDate: -1, createdAt: -1 });
    return docs.map(formatVoucherDto);
  }

  async function getDayBook(dateStr = '') {
    await ensureSystemLedgers();
    const query = { isDeleted: false };
    if (dateStr) {
      const start = new Date(dateStr);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(dateStr);
      end.setUTCHours(23, 59, 59, 999);
      query.voucherDate = { $gte: start, $lte: end };
    }
    const docs = await VoucherModel.find(query).sort({ voucherDate: -1, createdAt: -1 });
    return docs.map(formatVoucherDto);
  }

  async function getLedgerStatement({ ledgerId, from = '', to = '' }) {
    await ensureSystemLedgers();
    const ledger = await LedgerModel.findOne({ _id: ledgerId, isDeleted: false });
    if (!ledger) throw ledgerNotFound();

    const query = { isDeleted: false, 'entries.ledgerId': ledger._id };
    if (from || to) {
      query.voucherDate = {};
      if (from) query.voucherDate.$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        if (to.length <= 10) end.setUTCHours(23, 59, 59, 999);
        query.voucherDate.$lte = end;
      }
    }

    const vouchers = await VoucherModel.find(query).sort({ voucherDate: 1, createdAt: 1 });
    let runningSigned =
      ledger.openingBalanceType === 'Dr' ? ledger.openingBalancePaise : -ledger.openingBalancePaise;

    const rows = [
      {
        id: 'opening',
        date: from || ledger.createdAt,
        voucherNumber: 'OPENING',
        particulars: 'Opening Balance',
        debitPaise: ledger.openingBalanceType === 'Dr' ? ledger.openingBalancePaise : 0,
        creditPaise: ledger.openingBalanceType === 'Cr' ? ledger.openingBalancePaise : 0,
        balancePaise: Math.abs(runningSigned),
        side: runningSigned >= 0 ? 'Dr' : 'Cr',
      },
    ];

    for (const v of vouchers) {
      for (const e of v.entries || []) {
        if (String(e.ledgerId) !== String(ledger._id)) continue;
        runningSigned += (e.debitPaise || 0) - (e.creditPaise || 0);
        const opposite = (v.entries || []).find((x) => String(x.ledgerId) !== String(ledger._id));
        rows.push({
          id: `${v._id}-${rows.length}`,
          date: v.voucherDate,
          voucherNumber: v.voucherNumber,
          particulars: opposite?.ledgerNameSnapshot || v.narration || v.voucherType,
          debitPaise: e.debitPaise || 0,
          creditPaise: e.creditPaise || 0,
          balancePaise: Math.abs(runningSigned),
          side: runningSigned >= 0 ? 'Dr' : 'Cr',
        });
      }
    }

    return {
      ledger: { id: String(ledger._id), name: ledger.name, accountGroup: ledger.accountGroup },
      rows,
    };
  }

  async function getTrialBalance() {
    const ledgers = await computeAllLedgerBalances();
    const debitTotalPaise = ledgers
      .filter((l) => l.balanceSide === 'Dr')
      .reduce((s, l) => s + l.currentBalancePaise, 0);
    const creditTotalPaise = ledgers
      .filter((l) => l.balanceSide === 'Cr')
      .reduce((s, l) => s + l.currentBalancePaise, 0);
    return {
      ledgers,
      debitTotalPaise,
      creditTotalPaise,
      differencePaise: Math.abs(debitTotalPaise - creditTotalPaise),
    };
  }

  // Signed balances keep debit/credit sides intact (Dr positive, Cr negative) so statements
  // stay accurate even when a ledger group carries an opposite balance (e.g. overdrawn bank).
  function sumGroupsSigned(ledgers, groups) {
    return ledgers
      .filter((l) => groups.includes(l.accountGroup))
      .reduce(
        (sum, l) => sum + (l.balanceSide === 'Dr' ? l.currentBalancePaise : -l.currentBalancePaise),
        0
      );
  }

  async function getProfitAndLoss() {
    const ledgers = await computeAllLedgerBalances();
    // Income groups are credit-normal (negate signed), expense groups are debit-normal (keep signed).
    const salesPaise = -sumGroupsSigned(ledgers, ['Sales Accounts']);
    const purchasesPaise = sumGroupsSigned(ledgers, ['Purchase Accounts']);
    const closingStockPaise = await stockValueProvider();
    const indirectExpensesPaise = sumGroupsSigned(ledgers, ['Indirect Expenses']);
    const indirectIncomePaise = -sumGroupsSigned(ledgers, ['Indirect Income']);

    const grossProfitPaise = salesPaise + closingStockPaise - purchasesPaise;
    const netProfitPaise = grossProfitPaise + indirectIncomePaise - indirectExpensesPaise;

    return {
      salesPaise,
      purchasesPaise,
      closingStockPaise,
      grossProfitPaise,
      indirectIncomePaise,
      indirectExpensesPaise,
      netProfitPaise,
    };
  }

  async function getBalanceSheet() {
    const [ledgers, pnl] = await Promise.all([computeAllLedgerBalances(), getProfitAndLoss()]);
    // Liabilities are credit-normal (negate signed); assets are debit-normal (keep signed).
    const capitalPaise = -sumGroupsSigned(ledgers, ['Capital Account']);
    const creditorsPaise = -sumGroupsSigned(ledgers, ['Sundry Creditors']);
    const currentProfitPaise = pnl.netProfitPaise;
    const cashAndBankPaise = sumGroupsSigned(ledgers, ['Cash-in-Hand', 'Bank Accounts']);
    const debtorsPaise = sumGroupsSigned(ledgers, ['Sundry Debtors']);
    const closingStockPaise = pnl.closingStockPaise;

    return {
      liabilities: {
        capitalPaise,
        creditorsPaise,
        currentProfitPaise,
        totalPaise: capitalPaise + creditorsPaise + currentProfitPaise,
      },
      assets: {
        closingStockPaise,
        cashAndBankPaise,
        debtorsPaise,
        totalPaise: closingStockPaise + cashAndBankPaise + debtorsPaise,
      },
    };
  }

  return {
    registerStockValueProvider,
    listLedgers,
    createLedger,
    updateLedger,
    deleteLedger,
    listVouchers,
    createVoucher,
    updateVoucher,
    recordAutoSaleVoucher,
    recordAutoPurchaseVoucher,
    recordAutoBorrowPaymentVoucher,
    recordAutoSalesReturnVoucher,
    recordAutoPurchaseReturnVoucher,
    recordAutoExchangeVoucher,
    syncSaleVoucher,
    reversePurchaseVoucher,
    getDayBook,
    getLedgerStatement,
    getTrialBalance,
    getProfitAndLoss,
    getBalanceSheet,
  };
}

const accountingService = createAccountingService();
export default accountingService;
