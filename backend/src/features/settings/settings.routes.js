import { Router } from 'express';
import asyncHandler from '../../core/asyncHandler.js';
import { authenticate, requireAdmin } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import settingsService from './settings.service.js';
import {
  updateBarcodeCounterSchema,
  updatePrinterSchema,
  updateShopSchema,
} from './settings.validation.js';

export function createSettingsRouter(service = settingsService) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      const data = await service.getSettings();
      res.status(200).json({ success: true, data });
    })
  );

  router.put(
    '/shop',
    requireAdmin,
    validate(updateShopSchema),
    asyncHandler(async (req, res) => {
      const data = await service.updateShopInfo(req.body, req.user);
      res.status(200).json({ success: true, data });
    })
  );

  router.put(
    '/printer',
    requireAdmin,
    validate(updatePrinterSchema),
    asyncHandler(async (req, res) => {
      const data = await service.updatePrinter(req.body, req.user);
      res.status(200).json({ success: true, data });
    })
  );

  router.get(
    '/barcode-counter',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const data = await service.getBarcodeCounter();
      res.status(200).json({ success: true, data });
    })
  );

  router.put(
    '/barcode-counter',
    requireAdmin,
    validate(updateBarcodeCounterSchema),
    asyncHandler(async (req, res) => {
      const data = await service.updateBarcodeCounter(req.body, req.user);
      res.status(200).json({ success: true, data });
    })
  );

  return router;
}

export default createSettingsRouter;
