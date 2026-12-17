import eventBus from '../../core/eventBus.js';

/**
 * Emits an isolated audit log event for authentication lifecycle events.
 */
export function emitAuthAudit({ actorUserId, actorUsername, actionCategory, summary }) {
  eventBus.emitSafe('audit:record', {
    actorUserId,
    actorUsernameSnapshot: actorUsername,
    actionCategory,
    targetEntity: 'Auth',
    targetId: actorUserId ? String(actorUserId) : undefined,
    summary,
  });
}
