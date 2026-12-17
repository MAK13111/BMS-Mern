import eventBus from '../../core/eventBus.js';

/**
 * Emits an isolated audit log event for user management mutations.
 */
export function emitUserAudit({ actorUserId, actorUsername, actionCategory, targetId, summary, metadata }) {
  eventBus.emitSafe('audit:record', {
    actorUserId,
    actorUsernameSnapshot: actorUsername,
    actionCategory,
    targetEntity: 'User',
    targetId: targetId ? String(targetId) : undefined,
    summary,
    metadata,
  });
}
