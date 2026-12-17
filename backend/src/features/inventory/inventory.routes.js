import { Router } from 'express';
import asyncHandler from '../../core/asyncHandler.js';
import { authenticate, requireAdmin } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import inventoryService from './inventory.service.js';
import { updateItemSchema, updateThresholdSchema } from './inventory.validation.js';

/**
 * Inventory lookup and catalog router (FR-08, FR-09, FR-13, FR-14, FR-16, FR-22, FR-24).
 */
export function createInventoryRouter(service = inventoryService) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/pos-lookup',
    asyncHandler(async (req, res) => {
      const result = await service.lookupPosItems(req.query.q || '');
      res.status(200).json({ success: true, data: result });
    })
  );

  router.get(
    '/items',
    asyncHandler(async (req, res) => {
      const items = await service.listItems(
        { q: req.query.q || '', departmentId: req.query.departmentId || '' },
        req.user
      );
      res.status(200).json({ success: true, data: items });
    })
  );

  router.patch(
    '/items/:id/threshold',
    requireAdmin,
    validate(updateThresholdSchema),
    asyncHandler(async (req, res) => {
      const updated = await service.updateItemThreshold(req.params.id, req.body?.minStockThreshold);
      res.status(200).json({ success: true, data: updated });
    })
  );

  router.patch(
    '/items/:id',
    requireAdmin,
    validate(updateItemSchema),
    asyncHandler(async (req, res) => {
      const updated = await service.updateItem(req.params.id, req.body);
      res.status(200).json({ success: true, data: updated });
    })
  );

  router.get(
    '/valuation',
    asyncHandler(async (req, res) => {
      const summary = await service.getValuationSummary(req.user);
      res.status(200).json({ success: true, data: summary });
    })
  );

  router.get(
    '/old-data',
    asyncHandler(async (req, res) => {
      const items = await service.listOldDataItems({ q: req.query.q || '' }, req.user);
      res.status(200).json({ success: true, data: items });
    })
  );

  router.get(
    '/labels',
    asyncHandler(async (req, res) => {
      const labels = await service.listAvailableLabelsForBill(req.query.purchaseBillId || null);
      res.status(200).json({ success: true, data: labels });
    })
  );

  router.get(
    '/barcodes/:barcode/available',
    asyncHandler(async (req, res) => {
      const unit = await service.lookupAvailableBarcode(req.params.barcode);
      res.status(200).json({ success: true, data: unit });
    })
  );

  router.get(
    '/barcodes/:barcode/sold',
    asyncHandler(async (req, res) => {
      const unit = await service.lookupSoldBarcode(req.params.barcode);
      res.status(200).json({ success: true, data: unit });
    })
  );

  return router;
}

export default createInventoryRouter;
