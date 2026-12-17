import { registerAuditListeners } from './audit.events.js';
import createAuditRouter from './audit.routes.js';
import auditService, { createAuditService } from './audit.service.js';

export { auditService, createAuditRouter, createAuditService, registerAuditListeners };
export default createAuditRouter;
