import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate } from '../../shared/middleware/auth.middleware.js';
import validate from '../../shared/middleware/validate.middleware.js';
import { createAuthController } from './auth.controller.js';
import authService from './auth.service.js';
import { loginSchema, setupSchema } from './auth.validation.js';

/**
 * Builds the Express router for /api/auth (FR-01, FR-02) with rate limiting.
 */
export function createAuthRouter(service = authService, options = {}) {
  const router = Router();
  const controller = createAuthController(service);

  const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options.rateLimitMax ?? 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts. Please try again later.',
    },
  });

  router.get('/setup-status', controller.setupStatus);
  router.post('/setup', authRateLimiter, validate(setupSchema), controller.setup);
  router.post('/login', authRateLimiter, validate(loginSchema), controller.login);
  router.post('/logout', authenticate, controller.logout);
  router.get('/me', authenticate, controller.me);

  return router;
}

export default createAuthRouter;
