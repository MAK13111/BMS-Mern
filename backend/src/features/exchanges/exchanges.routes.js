import { Router } from 'express';
import { authenticate } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createExchangesController } from './exchanges.controller.js';
import exchangesService from './exchanges.service.js';
import { createExchangeSchema, listExchangesQuerySchema } from './exchanges.validation.js';

/**
 * Builds the Express router for /api/exchanges (FR-13).
 */
export function createExchangesRouter(service = exchangesService) {
  const router = Router();
  const controller = createExchangesController(service);

  router.use(authenticate);
  router.get('/', validate(listExchangesQuerySchema, 'query'), controller.listExchanges);
  router.post('/', validate(createExchangeSchema), controller.createExchange);

  return router;
}

export default createExchangesRouter;
