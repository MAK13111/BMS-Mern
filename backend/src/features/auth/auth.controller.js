import asyncHandler from '../../core/asyncHandler.js';

/**
 * Creates HTTP controller handlers for auth setup, login, logout, and session lookup.
 */
export function createAuthController(service) {
  return {
    setupStatus: asyncHandler(async (_req, res) => {
      const status = await service.getSetupStatus();
      res.status(200).json({ success: true, data: status });
    }),

    setup: asyncHandler(async (req, res) => {
      const session = await service.setupInitialAdmin(req.body);
      res.status(201).json({ success: true, data: session });
    }),

    login: asyncHandler(async (req, res) => {
      const session = await service.login(req.body);
      res.status(200).json({ success: true, data: session });
    }),

    logout: asyncHandler(async (req, res) => {
      const result = await service.logout(req.user);
      res.status(200).json({ success: true, data: result });
    }),

    me: asyncHandler(async (req, res) => {
      const user = await service.getCurrentUser(req.user.id);
      res.status(200).json({ success: true, data: user });
    }),
  };
}
