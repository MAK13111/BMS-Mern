import { Router } from 'express';
import asyncHandler from '../../core/asyncHandler.js';
import { authenticate } from '../../shared/middleware/auth.middleware.js';
import dashboardService from './dashboard.service.js';

export function createDashboardRouter(service = dashboardService) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const data = await service.getSnapshot(
        {
          preset: req.query.preset || 'month',
          from: req.query.from || '',
          to: req.query.to || '',
        },
        req.user
      );
      res.status(200).json({ success: true, data });
    })
  );

  return router;
}

export default createDashboardRouter;
