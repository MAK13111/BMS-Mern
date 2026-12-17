import asyncHandler from '../../core/asyncHandler.js';

/**
 * Creates HTTP controller handlers for Admin-only audit log viewing.
 */
export function createAuditController(service) {
  return {
    listAuditLogs: asyncHandler(async (req, res) => {
      const result = await service.listAuditLogs(req.validated?.query || req.query);
      res.status(200).json({ success: true, data: result });
    }),
  };
}
