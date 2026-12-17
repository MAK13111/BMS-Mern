import { registerAccountingEventListeners } from './accounting.events.js';
import createAccountingRouter from './accounting.routes.js';
import accountingService, { createAccountingService } from './accounting.service.js';

export {
  accountingService,
  createAccountingRouter,
  createAccountingService,
  registerAccountingEventListeners,
};
export default createAccountingRouter;
