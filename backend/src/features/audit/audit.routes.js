import { Router } from 'express';
import { authenticate, requireAdmin } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createAuditController } from './audit.controller.js';
import auditService from './audit.service.js';
import { listAuditQuerySchema } from './audit.validation.js';

/**
 * Builds the Express router for /api/audit (Admin-only per FR-28, FR-23).
 */
export function createAuditRouter(service = auditService) {
  const router = Router();
  const controller = createAuditController(service);

  router.use(authenticate, requireAdmin);
  router.get('/', validate(listAuditQuerySchema, 'query'), controller.listAuditLogs);

  return router;
}

export default createAuditRouter;
