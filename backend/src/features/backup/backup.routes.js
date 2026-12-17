import { Router } from 'express';
import asyncHandler from '../../core/asyncHandler.js';
import { authenticate, requireAdmin } from '../../shared/middleware/auth.middleware.js';
import backupService from './backup.service.js';

export function createBackupRouter(service = backupService) {
  const router = Router();
  router.use(authenticate, requireAdmin);

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      const data = await service.listBackups();
      res.status(200).json({ success: true, data });
    })
  );

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const data = await service.captureSnapshot('FULL_BACKUP', req.user);
      res.status(201).json({ success: true, data });
    })
  );

  router.get(
    '/:id/download',
    asyncHandler(async (req, res) => {
      const { fileName, content } = await service.getBackupDownload(req.params.id);
      res.status(200).json({ success: true, data: { fileName, content } });
    })
  );

  router.post(
    '/:id/restore',
    asyncHandler(async (req, res) => {
      const data = await service.restoreBackup(req.params.id, req.user);
      res.status(200).json({ success: true, data });
    })
  );

  router.post(
    '/import-old-data',
    asyncHandler(async (req, res) => {
      const data = await service.importOldData(req.body?.rows || [], req.user);
      res.status(201).json({ success: true, data });
    })
  );

  return router;
}

export default createBackupRouter;
