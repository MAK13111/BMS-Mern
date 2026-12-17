import asyncHandler from '../../core/asyncHandler.js';

/**
 * Creates HTTP controller handlers for user management & Staff permissions.
 */
export function createUsersController(service) {
  return {
    listUsers: asyncHandler(async (_req, res) => {
      const users = await service.listUsers();
      res.status(200).json({ success: true, data: users });
    }),

    createUser: asyncHandler(async (req, res) => {
      const created = await service.createUser(req.body, req.user);
      res.status(201).json({ success: true, data: created });
    }),

    updateUser: asyncHandler(async (req, res) => {
      const updated = await service.updateUser(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data: updated });
    }),

    resetPassword: asyncHandler(async (req, res) => {
      const updated = await service.resetPassword(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data: updated });
    }),

    deleteUser: asyncHandler(async (req, res) => {
      const deleted = await service.deleteUser(req.params.id, req.user);
      res.status(200).json({ success: true, data: deleted });
    }),

    updatePermissions: asyncHandler(async (req, res) => {
      const updated = await service.updatePermissions(req.params.id, req.body, req.user);
      res.status(200).json({ success: true, data: updated });
    }),
  };
}
