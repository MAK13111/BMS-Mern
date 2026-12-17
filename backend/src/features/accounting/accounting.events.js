import eventBus from '../../core/eventBus.js';
import logger from '../../core/logger.js';

let registered = false;

export function registerAccountingEventListeners(accountingSvc) {
  if (registered) return;
  registered = true;

  eventBus.on('sale:created', async ({ bill, actor }) => {
    try {
      await accountingSvc.recordAutoSaleVoucher(bill, actor?.id || null);
    } catch (err) {
      logger.error('Failed to auto-post sale voucher', { message: err.message });
    }
  });

  eventBus.on('purchase:created', async ({ bill, actor }) => {
    try {
      await accountingSvc.recordAutoPurchaseVoucher(bill, actor?.id || null);
    } catch (err) {
      logger.error('Failed to auto-post purchase voucher', { message: err.message });
    }
  });

  eventBus.on('borrow:payment_recorded', async ({ payment, account, actor }) => {
    try {
      await accountingSvc.recordAutoBorrowPaymentVoucher(payment, account, actor?.id || null);
    } catch (err) {
      logger.error('Failed to auto-post borrow payment voucher', { message: err.message });
    }
  });

  eventBus.on('sale:updated', async ({ bill, actor }) => {
    try {
      await accountingSvc.syncSaleVoucher(bill, actor?.id || null);
    } catch (err) {
      logger.error('Failed to sync sale voucher after edit', { message: err.message });
    }
  });

  eventBus.on('purchase:deleted', async ({ bill }) => {
    try {
      await accountingSvc.reversePurchaseVoucher(bill);
    } catch (err) {
      logger.error('Failed to reverse purchase voucher on delete', { message: err.message });
    }
  });

  eventBus.on('purchaseReturn:created', async ({ returnBill, actor }) => {
    try {
      await accountingSvc.recordAutoPurchaseReturnVoucher(returnBill, actor?.id || null);
    } catch (err) {
      logger.error('Failed to auto-post purchase return voucher', { message: err.message });
    }
  });

  eventBus.on('salesReturn:created', async ({ returnBill, actor }) => {
    try {
      await accountingSvc.recordAutoSalesReturnVoucher(returnBill, actor?.id || null);
    } catch (err) {
      logger.error('Failed to auto-post sales return voucher', { message: err.message });
    }
  });

  eventBus.on('exchange:created', async ({ exchangeBill, actor }) => {
    try {
      await accountingSvc.recordAutoExchangeVoucher(exchangeBill, actor?.id || null);
    } catch (err) {
      logger.error('Failed to auto-post exchange voucher', { message: err.message });
    }
  });
}
