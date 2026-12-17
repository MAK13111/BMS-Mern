import { Router } from 'express';
import { authenticate } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createReturnsController } from './returns.controller.js';
import returnsService from './returns.service.js';
import {
  createPurchaseReturnSchema,
  createSalesReturnSchema,
  listReturnsQuerySchema,
} from './returns.validation.js';

/**
 * Builds the Express router for /api/returns (FR-08 Purchase Returns & FR-14 Sales Returns).
 */
export function createReturnsRouter(service = returnsService) {
  const router = Router();
  const controller = createReturnsController(service);

  router.use(authenticate);

  router.get(
    '/purchases',
    validate(listReturnsQuerySchema, 'query'),
    controller.listPurchaseReturns
  );
  router.post(
    '/purchases',
    validate(createPurchaseReturnSchema),
    controller.createPurchaseReturn
  );

  router.get(
    '/sales',
    validate(listReturnsQuerySchema, 'query'),
    controller.listSalesReturns
  );
  router.post(
    '/sales',
    validate(createSalesReturnSchema),
    controller.createSalesReturn
  );

  return router;
}

export default createReturnsRouter;
