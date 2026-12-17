import eventBus from '../../core/eventBus.js';
import auditService from './audit.service.js';

let listenersRegistered = false;

/**
 * Registers isolated eventBus listeners for audit log persistence (FR-28).
 */
export function registerAuditListeners(service = auditService) {
  if (listenersRegistered) return;
  eventBus.onSafe('audit:record', async (payload) => {
    if (!payload?.actionCategory || !payload?.summary) return;
    await service.recordAudit(payload);
  });
  listenersRegistered = true;
}
