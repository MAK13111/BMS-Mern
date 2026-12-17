import { Router } from 'express';
import { authenticate, requireAdmin } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createPurchasesController } from './purchases.controller.js';
import purchasesService from './purchases.service.js';
import {
  createPurchaseSchema,
  listPurchasesQuerySchema,
  purchaseIdParamSchema,
} from './purchases.validation.js';

/**
 * Builds the Express router for /api/purchases (FR-04, FR-05, FR-06, FR-07, FR-23).
 */
export function createPurchasesRouter(service = purchasesService) {
  const router = Router();
  const controller = createPurchasesController(service);

  router.use(authenticate);

  router.get('/', validate(listPurchasesQuerySchema, 'query'), controller.listPurchases);
  router.get('/:id', validate(purchaseIdParamSchema, 'params'), controller.getPurchase);
  router.get('/:id/barcodes', validate(purchaseIdParamSchema, 'params'), controller.getBarcodes);
  router.post('/', validate(createPurchaseSchema), controller.createPurchase);
  router.delete(
    '/:id',
    requireAdmin,
    validate(purchaseIdParamSchema, 'params'),
    controller.deletePurchase
  );

  return router;
}

export default createPurchasesRouter;
