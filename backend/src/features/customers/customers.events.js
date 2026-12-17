import eventBus from '../../core/eventBus.js';

export function emitCustomerAudit({ actor, actionCategory, targetId, summary, metadata }) {
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory,
    targetEntity: 'Customer',
    targetId: targetId ? String(targetId) : undefined,
    summary,
    metadata,
  });
}
