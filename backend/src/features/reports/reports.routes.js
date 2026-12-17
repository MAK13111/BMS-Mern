import { Router } from 'express';
import asyncHandler from '../../core/asyncHandler.js';
import { authenticate, requirePermission } from '../../shared/middleware/auth.middleware.js';
import reportsService from './reports.service.js';

export function createReportsRouter(service = reportsService) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/analytics',
    asyncHandler(async (req, res) => {
      const data = await service.getAnalytics(
        { from: req.query.from || '', to: req.query.to || '' },
        req.user
      );
      res.status(200).json({ success: true, data });
    })
  );

  router.get(
    '/monthly',
    asyncHandler(async (req, res) => {
      const data = await service.getMonthlyReport(req.query.year);
      res.status(200).json({ success: true, data });
    })
  );

  router.get(
    '/profit',
    requirePermission('canViewProfitReport'),
    asyncHandler(async (req, res) => {
      const data = await service.getProfitReport({
        from: req.query.from || '',
        to: req.query.to || '',
      });
      res.status(200).json({ success: true, data });
    })
  );

  return router;
}

export default createReportsRouter;
