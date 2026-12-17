import { Router } from 'express';
import { authenticate, requirePermission } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createSalesController } from './sales.controller.js';
import salesService from './sales.service.js';
import {
  createSaleSchema,
  listSalesQuerySchema,
  saleIdParamSchema,
  updateSaleSchema,
} from './sales.validation.js';

/**
 * Builds the Express router for /api/sales (FR-09..FR-12, FR-29, FR-30).
 */
export function createSalesRouter(service = salesService) {
  const router = Router();
  const controller = createSalesController(service);

  router.use(authenticate);

  router.get('/', validate(listSalesQuerySchema, 'query'), controller.listSales);
  router.get('/:id', validate(saleIdParamSchema, 'params'), controller.getSale);
  router.post('/', validate(createSaleSchema), controller.createSale);
  router.patch(
    '/:id',
    requirePermission('canEditSaleBills'),
    validate(saleIdParamSchema, 'params'),
    validate(updateSaleSchema),
    controller.updateSale
  );

  return router;
}

export default createSalesRouter;
