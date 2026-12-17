import { registerBorrowEventListeners } from './borrow.events.js';
import createBorrowRouter from './borrow.routes.js';
import borrowService, { createBorrowService } from './borrow.service.js';

export {
  borrowService,
  createBorrowRouter,
  createBorrowService,
  registerBorrowEventListeners,
};
export default createBorrowRouter;
