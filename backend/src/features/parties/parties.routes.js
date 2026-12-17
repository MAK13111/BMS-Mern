import { Router } from 'express';
import { authenticate, requireAdmin } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createPartiesController } from './parties.controller.js';
import partiesService from './parties.service.js';
import {
  createDepartmentSchema,
  createPartySchema,
  idParamSchema,
  updateDepartmentSchema,
  updatePartySchema,
} from './parties.validation.js';

/**
 * Builds the Express router for /api/parties (Parties & Departments per FR-17, FR-25, FR-23).
 */
export function createPartiesRouter(service = partiesService) {
  const router = Router();
  const controller = createPartiesController(service);

  router.use(authenticate);

  // Supplier Parties
  router.get('/', controller.listParties);
  router.post('/', validate(createPartySchema), controller.createParty);
  router.patch(
    '/:id',
    validate(idParamSchema, 'params'),
    validate(updatePartySchema),
    controller.updateParty
  );
  router.delete('/:id', requireAdmin, validate(idParamSchema, 'params'), controller.deleteParty);

  // Product Departments
  router.get('/departments', controller.listDepartments);
  router.post('/departments', validate(createDepartmentSchema), controller.createDepartment);
  router.patch(
    '/departments/:id',
    validate(idParamSchema, 'params'),
    validate(updateDepartmentSchema),
    controller.updateDepartment
  );
  router.delete(
    '/departments/:id',
    requireAdmin,
    validate(idParamSchema, 'params'),
    controller.deleteDepartment
  );

  return router;
}

export default createPartiesRouter;
