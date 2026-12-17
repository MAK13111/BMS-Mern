import eventBus from '../../core/eventBus.js';

export function emitPartyAudit({ actor, actionCategory, targetEntity, targetId, summary, metadata }) {
  eventBus.emitSafe('audit:record', {
    actorUserId: actor?.id,
    actorUsernameSnapshot: actor?.username || 'System',
    actionCategory,
    targetEntity,
    targetId: targetId ? String(targetId) : undefined,
    summary,
    metadata,
  });
}
