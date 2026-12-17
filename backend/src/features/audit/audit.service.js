import AuditLog from './audit.model.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toAuditDto(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id),
    actorUserId: plain.actorUserId ? String(plain.actorUserId) : null,
    actorUsername: plain.actorUsernameSnapshot,
    actionCategory: plain.actionCategory,
    targetEntity: plain.targetEntity || '',
    targetId: plain.targetId || '',
    summary: plain.summary,
    metadata: plain.metadata || null,
    createdAt: plain.createdAt,
  };
}

/**
 * Factory creating the audit log service (supports injected model for isolated tests).
 */
export function createAuditService(AuditModel = AuditLog) {
  async function recordAudit(payload) {
    const doc = await AuditModel.create({
      actorUserId: payload.actorUserId || null,
      actorUsernameSnapshot: payload.actorUsernameSnapshot || 'System',
      actionCategory: payload.actionCategory,
      targetEntity: payload.targetEntity || '',
      targetId: payload.targetId ? String(payload.targetId) : '',
      summary: payload.summary,
      metadata: payload.metadata ?? null,
    });
    return toAuditDto(doc);
  }

  async function listAuditLogs({
    actionCategory,
    actor,
    search,
    startDate,
    endDate,
    page = 1,
    limit = 25,
  } = {}) {
    const query = {};

    if (actionCategory) {
      query.actionCategory = actionCategory;
    }
    if (actor) {
      query.actorUsernameSnapshot = new RegExp(escapeRegex(actor), 'i');
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { summary: regex },
        { targetId: regex },
        { actorUsernameSnapshot: regex },
        { actionCategory: regex },
      ];
    }
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        if (endDate.length <= 10) {
          end.setUTCHours(23, 59, 59, 999);
        }
        query.createdAt.$lte = end;
      }
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      AuditModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      AuditModel.countDocuments(query),
    ]);

    return {
      items: docs.map(toAuditDto),
      pagination: { page, limit, total },
    };
  }

  async function listRecent(limit = 10) {
    const docs = await AuditModel.find({}).sort({ createdAt: -1 }).limit(limit);
    return docs.map(toAuditDto);
  }

  return {
    recordAudit,
    listAuditLogs,
    listRecent,
  };
}

const auditService = createAuditService();
export default auditService;
