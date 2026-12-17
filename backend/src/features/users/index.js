import { DEFAULT_STAFF_PERMISSIONS } from './users.model.js';
import createUsersRouter from './users.routes.js';
import usersService from './users.service.js';

export { createUsersRouter, DEFAULT_STAFF_PERMISSIONS, usersService };
export default createUsersRouter;
