import { Router } from 'express';
import { authenticate } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createCustomersController } from './customers.controller.js';
import customersService from './customers.service.js';
import {
  createCustomerSchema,
  customerIdParamSchema,
  updateCustomerSchema,
} from './customers.validation.js';

/**
 * Builds the Express router for /api/customers (FR-26).
 */
export function createCustomersRouter(service = customersService) {
  const router = Router();
  const controller = createCustomersController(service);

  router.use(authenticate);

  router.get('/', controller.listCustomers);
  router.get('/:id/history', validate(customerIdParamSchema, 'params'), controller.getHistory);
  router.post('/', validate(createCustomerSchema), controller.createCustomer);
  router.patch(
    '/:id',
    validate(customerIdParamSchema, 'params'),
    validate(updateCustomerSchema),
    controller.updateCustomer
  );

  return router;
}

export default createCustomersRouter;
