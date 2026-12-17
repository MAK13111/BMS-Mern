import { Router } from 'express';
import { authenticate, requireAdmin } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createUsersController } from './users.controller.js';
import usersService from './users.service.js';
import {
  createUserSchema,
  resetPasswordSchema,
  updatePermissionsSchema,
  updateUserSchema,
  userIdParamSchema,
} from './users.validation.js';

/**
 * Builds the Express router for /api/users (Admin-only per FR-03, FR-23, FR-29).
 */
export function createUsersRouter(service = usersService) {
  const router = Router();
  const controller = createUsersController(service);

  router.use(authenticate, requireAdmin);

  router.get('/', controller.listUsers);
  router.post('/', validate(createUserSchema), controller.createUser);
  router.patch(
    '/:id',
    validate(userIdParamSchema, 'params'),
    validate(updateUserSchema),
    controller.updateUser
  );
  router.patch(
    '/:id/password',
    validate(userIdParamSchema, 'params'),
    validate(resetPasswordSchema),
    controller.resetPassword
  );
  router.patch(
    '/:id/permissions',
    validate(userIdParamSchema, 'params'),
    validate(updatePermissionsSchema),
    controller.updatePermissions
  );
  router.delete('/:id', validate(userIdParamSchema, 'params'), controller.deleteUser);

  return router;
}

export default createUsersRouter;
