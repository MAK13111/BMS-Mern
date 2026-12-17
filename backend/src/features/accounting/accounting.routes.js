import { Router } from 'express';
import {
  authenticate,
  requireAdmin,
  requirePermission,
} from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createAccountingController } from './accounting.controller.js';
import accountingService from './accounting.service.js';
import {
  createLedgerSchema,
  createVoucherSchema,
  ledgerIdParamSchema,
  updateLedgerSchema,
  updateVoucherSchema,
  voucherIdParamSchema,
} from './accounting.validation.js';

export function createAccountingRouter(service = accountingService) {
  const router = Router();
  const controller = createAccountingController(service);

  router.use(authenticate);

  router.get('/ledgers', controller.listLedgers);
  router.post('/ledgers', validate(createLedgerSchema), controller.createLedger);
  router.patch(
    '/ledgers/:id',
    validate(ledgerIdParamSchema, 'params'),
    validate(updateLedgerSchema),
    controller.updateLedger
  );
  router.delete(
    '/ledgers/:id',
    requireAdmin,
    validate(ledgerIdParamSchema, 'params'),
    controller.deleteLedger
  );

  router.get('/vouchers', controller.listVouchers);
  router.post(
    '/vouchers',
    requirePermission('canManageVouchers'),
    validate(createVoucherSchema),
    controller.createVoucher
  );
  router.patch(
    '/vouchers/:id',
    requirePermission('canManageVouchers'),
    validate(voucherIdParamSchema, 'params'),
    validate(updateVoucherSchema),
    controller.updateVoucher
  );

  router.get('/day-book', controller.getDayBook);
  router.get('/ledger-statement', controller.getLedgerStatement);
  router.get('/trial-balance', controller.getTrialBalance);
  router.get(
    '/balance-sheet',
    requirePermission('canViewBalanceSheet'),
    controller.getBalanceSheet
  );
  router.get(
    '/profit-loss',
    requirePermission('canViewBalanceSheet'),
    controller.getProfitAndLoss
  );

  return router;
}

export default createAccountingRouter;
