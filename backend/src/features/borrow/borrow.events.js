import eventBus from '../../core/eventBus.js';
import logger from '../../core/logger.js';

export function emitBorrowPaymentRecorded(payment, account, actor) {
  eventBus.emitSafe('borrow:payment_recorded', { payment, account, actor });
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory: 'BORROW_PAYMENT',
    targetEntity: 'CreditAccount',
    targetId: account.id,
    summary: `Recorded ₹${(payment.amountPaise / 100).toFixed(2)} (${payment.paymentMode}) on ${account.accountType} #${account.billNumber}`,
    metadata: {
      amountPaise: payment.amountPaise,
      remainingAmountPaise: account.remainingAmountPaise,
    },
  });
}

let registered = false;

export function registerBorrowEventListeners(borrowSvc) {
  if (registered) return;
  registered = true;

  eventBus.on('purchase:created', async ({ bill }) => {
    try {
      await borrowSvc.syncPurchaseBill(bill);
    } catch (err) {
      logger.error('Failed to sync purchase credit account', { message: err.message });
    }
  });

  eventBus.on('purchase:deleted', async ({ bill }) => {
    try {
      await borrowSvc.markDeleted('PAYABLE', bill.id);
    } catch (err) {
      logger.error('Failed to mark purchase credit account deleted', { message: err.message });
    }
  });

  eventBus.on('sale:created', async ({ bill }) => {
    try {
      await borrowSvc.syncSaleBill(bill);
    } catch (err) {
      logger.error('Failed to sync sale credit account', { message: err.message });
    }
  });

  eventBus.on('sale:updated', async ({ bill }) => {
    try {
      await borrowSvc.syncSaleBill(bill);
    } catch (err) {
      logger.error('Failed to re-sync sale credit account after edit', { message: err.message });
    }
  });

  eventBus.on('salesReturn:created', async ({ returnBill }) => {
    try {
      await borrowSvc.applySalesReturn(returnBill);
    } catch (err) {
      logger.error('Failed to adjust receivable account for sales return', { message: err.message });
    }
  });

  eventBus.on('purchaseReturn:created', async ({ returnBill }) => {
    try {
      await borrowSvc.applyPurchaseReturn(returnBill);
    } catch (err) {
      logger.error('Failed to adjust payable account for purchase return', { message: err.message });
    }
  });
}
