import AppError from './AppError.js';
import logger from './logger.js';

/**
 * Fallback middleware for unmatched API routes.
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
}

/**
 * Global Express error handler returning a consistent JSON shape without stack traces.
 */
export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');
  const message =
    err.isOperational || statusCode < 500 ? err.message : 'An unexpected server error occurred';

  logger.error('Request error', {
    method: req.method,
    url: req.originalUrl,
    statusCode,
    code,
    error: err.message,
  });

  res.status(statusCode).json({
    success: false,
    code,
    message,
  });
}
