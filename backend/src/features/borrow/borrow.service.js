import runInTransaction from '../../shared/utils/transaction.js';
import { customersService as defaultCustomersService } from '../customers/index.js';
import { borrowAccountNotFound, invalidPaymentAmount } from './borrow.errors.js';
import { emitBorrowPaymentRecorded } from './borrow.events.js';
import { BorrowPayment, CreditAccount } from './borrow.model.js';

function resolveStatus(totalPaise, paidPaise, dueDate) {
  const remaining = Math.max(0, totalPaise - paidPaise);
  if (remaining === 0) return 'Paid';
  if (dueDate) {
    const due = new Date(dueDate);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (!Number.isNaN(due.getTime()) && due < todayStart) {
      return 'Overdue';
    }
  }
  return paidPaise > 0 ? 'Partial' : 'Pending';
}

function toAccountDto(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const remaining = Math.max(0, plain.totalAmountPaise - plain.paidAmountPaise);
  const computedStatus = resolveStatus(plain.totalAmountPaise, plain.paidAmountPaise, plain.dueDate);
  return {
    id: String(plain._id),
    accountType: plain.accountType,
    billId: String(plain.billId),
    billNumber: plain.billNumber,
    billDate: plain.billDate,
    dueDate: plain.dueDate || null,
    counterpartyId: plain.counterpartyId ? String(plain.counterpartyId) : null,
    counterpartyName: plain.counterpartyName,
    counterpartyPhone: plain.counterpartyPhone || '',
    totalAmountPaise: plain.totalAmountPaise,
    paidAmountPaise: plain.paidAmountPaise,
    remainingAmountPaise: remaining,
    status: computedStatus,
    createdAt: plain.createdAt,
  };
}

function toPaymentDto(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id),
    creditAccountId: String(plain.creditAccountId),
    accountType: plain.accountType,
    amountPaise: plain.amountPaise,
    paymentDate: plain.paymentDate,
    paymentMode: plain.paymentMode,
    referenceNumber: plain.referenceNumber || '',
    notes: plain.notes || '',
    createdAt: plain.createdAt,
  };
}

/**
 * Factory creating the borrow payables & receivables service (FR-15).
 */
export function createBorrowService(
  AccountModel = CreditAccount,
  PaymentModel = BorrowPayment,
  txRunner = runInTransaction,
  customersSvc = defaultCustomersService
) {
  let purchaseProvider = null;
  let saleProvider = null;

  function registerCreditBillProviders({ getPurchaseBills, getSaleBills }) {
    if (getPurchaseBills) purchaseProvider = getPurchaseBills;
    if (getSaleBills) saleProvider = getSaleBills;
  }

  async function syncPurchaseBill(bill) {
    if (!bill || bill.paymentType !== 'Credited' || bill.isDeleted) return null;
    const total = Number(bill.netPayablePaise || 0);
    const paid = Number(bill.upfrontPaidPaise || 0);
    const remaining = Math.max(0, total - paid);
    const doc = await AccountModel.findOneAndUpdate(
      { accountType: 'PAYABLE', billId: bill.id },
      {
        $setOnInsert: {
          accountType: 'PAYABLE',
          billId: bill.id,
          billNumber: bill.billNumber,
          billDate: bill.billDate,
          dueDate: bill.dueDate || null,
          counterpartyId: bill.partyId || null,
          counterpartyName: bill.partySnapshot?.name || 'Supplier',
          counterpartyPhone: bill.partySnapshot?.phone || '',
          totalAmountPaise: total,
          paidAmountPaise: paid,
          remainingAmountPaise: remaining,
          status: resolveStatus(total, paid, bill.dueDate),
          isDeleted: false,
          schemaVersion: 1,
        },
      },
      { upsert: true, new: true }
    );
    return toAccountDto(doc);
  }

  async function syncSaleBill(bill) {
    if (!bill || bill.paymentCategory !== 'Credited' || bill.isDeleted) return null;
    // Credited returns reduce the receivable total; subtract returned line values so re-syncs stay consistent.
    const returnedPaise = (bill.items || []).reduce((sum, item) => {
      const qty = Number(item.quantity || 0);
      const returnedQty = Number(item.returnedQty || 0);
      if (qty <= 0 || returnedQty <= 0) return sum;
      return sum + Math.round(Number(item.lineTotalPaise || 0) / qty) * returnedQty;
    }, 0);
    const total = Math.max(0, Number(bill.netPayablePaise || 0) - returnedPaise);
    const existing = await AccountModel.findOne({ accountType: 'RECEIVABLE', billId: bill.id });

    if (existing) {
      // Sale Bill edit (FR-12): re-sync bill details and totals while preserving recorded payments.
      const paid = Math.min(Number(existing.paidAmountPaise || 0), total);
      const remaining = Math.max(0, total - paid);
      const updated = await AccountModel.findOneAndUpdate(
        { _id: existing._id },
        {
          $set: {
            billNumber: bill.billNumber,
            billDate: bill.billDate,
            dueDate: bill.dueDate || null,
            counterpartyId: bill.customerId || null,
            counterpartyName: bill.customerSnapshot?.name || 'Walk-in Customer',
            counterpartyPhone: bill.customerSnapshot?.phone || '',
            totalAmountPaise: total,
            paidAmountPaise: paid,
            remainingAmountPaise: remaining,
            status: resolveStatus(total, paid, bill.dueDate),
            isDeleted: false,
          },
        },
        { new: true }
      );
      return toAccountDto(updated);
    }

    const paid = Number(bill.upfrontPaidPaise || 0);
    const remaining = Math.max(0, total - paid);
    const doc = await AccountModel.findOneAndUpdate(
      { accountType: 'RECEIVABLE', billId: bill.id },
      {
        $setOnInsert: {
          accountType: 'RECEIVABLE',
          billId: bill.id,
          billNumber: bill.billNumber,
          billDate: bill.billDate,
          dueDate: bill.dueDate || null,
          counterpartyId: bill.customerId || null,
          counterpartyName: bill.customerSnapshot?.name || 'Walk-in Customer',
          counterpartyPhone: bill.customerSnapshot?.phone || '',
          totalAmountPaise: total,
          paidAmountPaise: paid,
          remainingAmountPaise: remaining,
          status: resolveStatus(total, paid, bill.dueDate),
          isDeleted: false,
          schemaVersion: 1,
        },
      },
      { upsert: true, new: true }
    );
    return toAccountDto(doc);
  }

  /**
   * Reduces the linked receivable account when a Sales Return is created against a credited bill (FR-14, Rule 12).
   */
  async function applySalesReturn(returnBill) {
    if (!returnBill?.originalSaleBillId || !returnBill.totalAmountPaise) return null;
    const existing = await AccountModel.findOne({
      accountType: 'RECEIVABLE',
      billId: returnBill.originalSaleBillId,
      isDeleted: false,
    });
    if (!existing) return null;
    const total = Math.max(0, Number(existing.totalAmountPaise || 0) - Number(returnBill.totalAmountPaise));
    const paid = Number(existing.paidAmountPaise || 0);
    const remaining = Math.max(0, total - paid);
    const status = total > 0 && paid >= total ? 'Paid' : resolveStatus(total, paid, existing.dueDate);
    const updated = await AccountModel.findOneAndUpdate(
      { _id: existing._id },
      {
        $set: {
          totalAmountPaise: total,
          remainingAmountPaise: remaining,
          status,
        },
      },
      { new: true }
    );
    return toAccountDto(updated);
  }

  /**
   * Reduces the linked supplier payable account when a Purchase Return is created (FR-08, Rule 12).
   */
  async function applyPurchaseReturn(returnBill) {
    if (!returnBill?.items?.length || !returnBill.totalAmountPaise) return [];
    const reductions = new Map();
    for (const item of returnBill.items) {
      const billId = item.purchaseBillId ? String(item.purchaseBillId) : null;
      if (!billId) continue;
      reductions.set(billId, (reductions.get(billId) || 0) + Number(item.lineTotalPaise || 0));
    }
    const updatedAccounts = [];
    for (const [billId, amountPaise] of reductions.entries()) {
      const existing = await AccountModel.findOne({
        accountType: 'PAYABLE',
        billId,
        isDeleted: false,
      });
      if (!existing || amountPaise <= 0) continue;
      const total = Math.max(0, Number(existing.totalAmountPaise || 0) - amountPaise);
      const paid = Number(existing.paidAmountPaise || 0);
      const remaining = Math.max(0, total - paid);
      const status =
        total > 0 && paid >= total ? 'Paid' : resolveStatus(total, paid, existing.dueDate);
      const updated = await AccountModel.findOneAndUpdate(
        { _id: existing._id },
        {
          $set: {
            totalAmountPaise: total,
            remainingAmountPaise: remaining,
            status,
          },
        },
        { new: true }
      );
      updatedAccounts.push(toAccountDto(updated));
    }
    return updatedAccounts;
  }

  async function syncMissingFromProviders(accountType = null) {
    if ((!accountType || accountType === 'PAYABLE') && purchaseProvider) {
      const purchases = await purchaseProvider({ includeDeleted: false });
      for (const pb of purchases) {
        if (pb.paymentType === 'Credited') {
          await syncPurchaseBill(pb);
        }
      }
    }
    if ((!accountType || accountType === 'RECEIVABLE') && saleProvider) {
      const sales = await saleProvider({});
      for (const sb of sales) {
        if (sb.paymentCategory === 'Credited') {
          await syncSaleBill(sb);
        }
      }
    }
  }

  async function markDeleted(accountType, billId) {
    await AccountModel.findOneAndUpdate(
      { accountType, billId },
      { $set: { isDeleted: true } }
    );
  }

  async function listAccounts({ accountType, status = '', search = '', startDate = '', endDate = '' } = {}) {
    await syncMissingFromProviders(accountType);

    const query = { isDeleted: false, accountType };
    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { billNumber: regex },
        { counterpartyName: regex },
        { counterpartyPhone: regex },
      ];
    }
    if (startDate || endDate) {
      query.billDate = {};
      if (startDate) query.billDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (endDate.length <= 10) end.setUTCHours(23, 59, 59, 999);
        query.billDate.$lte = end;
      }
    }

    const docs = await AccountModel.find(query).sort({ billDate: -1, createdAt: -1 });
    let items = docs.map(toAccountDto);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayPayments = await PaymentModel.find({
      accountType,
      paymentDate: { $gte: todayStart },
    });
    const paidTodayPaise = todayPayments.reduce((sum, p) => sum + (p.amountPaise || 0), 0);

    const summary = {
      totalPaise: items.reduce((s, r) => s + r.totalAmountPaise, 0),
      paidPaise: items.reduce((s, r) => s + r.paidAmountPaise, 0),
      remainingPaise: items.reduce((s, r) => s + r.remainingAmountPaise, 0),
      overdueCount: items.filter((r) => r.status === 'Overdue').length,
      paidTodayPaise,
    };

    if (status) {
      items = items.filter((r) => r.status === status);
    }

    return { summary, items };
  }

  async function listPayments(creditAccountId) {
    const account = await AccountModel.findOne({ _id: creditAccountId, isDeleted: false });
    if (!account) throw borrowAccountNotFound();
    const payments = await PaymentModel.find({ creditAccountId }).sort({ paymentDate: -1, createdAt: -1 });
    return {
      account: toAccountDto(account),
      payments: payments.map(toPaymentDto),
    };
  }

  async function recordPayment(creditAccountId, payload, actor) {
    const result = await txRunner(async (session) => {
      const account = await AccountModel.findOne(
        { _id: creditAccountId, isDeleted: false },
        null,
        session ? { session } : undefined
      );
      if (!account) throw borrowAccountNotFound();

      const remaining = Math.max(0, account.totalAmountPaise - account.paidAmountPaise);
      if (payload.amountPaise <= 0 || payload.amountPaise > remaining) {
        throw invalidPaymentAmount(remaining);
      }

      const createdArr = await PaymentModel.create(
        [
          {
            creditAccountId: account._id,
            accountType: account.accountType,
            amountPaise: payload.amountPaise,
            paymentDate: payload.paymentDate || new Date(),
            paymentMode: payload.paymentMode || 'Cash',
            referenceNumber: payload.referenceNumber || '',
            notes: payload.notes || '',
            recordedBy: actor.id,
          },
        ],
        session ? { session } : undefined
      );
      const paymentDoc = Array.isArray(createdArr) ? createdArr[0] : createdArr;

      account.paidAmountPaise += payload.amountPaise;
      account.remainingAmountPaise = Math.max(0, account.totalAmountPaise - account.paidAmountPaise);
      account.status = resolveStatus(
        account.totalAmountPaise,
        account.paidAmountPaise,
        account.dueDate
      );
      await account.save(session ? { session } : undefined);

      // Paying down a customer receivable also lowers their outstanding credit balance (FR-15, FR-26).
      if (account.accountType === 'RECEIVABLE' && account.counterpartyId) {
        await customersSvc.adjustCreditBalance(
          String(account.counterpartyId),
          -payload.amountPaise,
          session
        );
      }

      return {
        account: toAccountDto(account),
        payment: toPaymentDto(paymentDoc),
      };
    });

    emitBorrowPaymentRecorded(result.payment, result.account, actor);
    return result;
  }

  async function getDashboardSummary() {
    await syncMissingFromProviders(null);
    const docs = await AccountModel.find({ isDeleted: false });
    let receivablesPaise = 0;
    let payablesPaise = 0;
    let receivableCount = 0;
    let payableCount = 0;
    let overdueCount = 0;

    for (const d of docs) {
      const rem = Math.max(0, (d.totalAmountPaise || 0) - (d.paidAmountPaise || 0));
      const status = resolveStatus(d.totalAmountPaise, d.paidAmountPaise, d.dueDate);
      if (status === 'Overdue') overdueCount += 1;
      if (d.accountType === 'RECEIVABLE' && rem > 0) {
        receivablesPaise += rem;
        receivableCount += 1;
      } else if (d.accountType === 'PAYABLE' && rem > 0) {
        payablesPaise += rem;
        payableCount += 1;
      }
    }

    return { receivablesPaise, payablesPaise, receivableCount, payableCount, overdueCount };
  }

  return {
    registerCreditBillProviders,
    syncPurchaseBill,
    syncSaleBill,
    applySalesReturn,
    applyPurchaseReturn,
    markDeleted,
    listAccounts,
    listPayments,
    recordPayment,
    getDashboardSummary,
  };
}

const borrowService = createBorrowService();
export default borrowService;
