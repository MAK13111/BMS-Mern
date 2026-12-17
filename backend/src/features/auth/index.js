import createAuthRouter from './auth.routes.js';
import authService, { createAuthService } from './auth.service.js';

export { authService, createAuthRouter, createAuthService };
export default createAuthRouter;
