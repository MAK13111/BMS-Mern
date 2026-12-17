import { Router } from 'express';
import { authenticate, requirePermission } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createBorrowController } from './borrow.controller.js';
import borrowService from './borrow.service.js';
import { listBorrowQuerySchema, recordPaymentSchema } from './borrow.validation.js';

export function createBorrowRouter(service = borrowService) {
  const router = Router();
  const controller = createBorrowController(service);

  router.use(authenticate);

  router.get('/', validate(listBorrowQuerySchema, 'query'), controller.list);
  router.get('/:id/payments', controller.listPayments);
  router.post(
    '/:id/payments',
    requirePermission('canRecordBorrowPayments'),
    validate(recordPaymentSchema),
    controller.recordPayment
  );

  return router;
}

export default createBorrowRouter;
