import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import AppError from '../../core/AppError.js';
import asyncHandler from '../../core/asyncHandler.js';

let activeUserResolver = null;

/**
 * Registers a callback used by authenticate() to verify a token holder is still active.
 * Keeps shared/ free of feature model imports.
 * @param {(userId: string) => Promise<{ id: string, username: string, role: string, isActive: boolean, permissions: object } | null>} resolver
 */
export function registerActiveUserResolver(resolver) {
  activeUserResolver = resolver;
}

/**
 * Extracts Bearer token from Authorization header.
 * @param {import('express').Request} req
 * @returns {string | null}
 */
function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

/**
 * Verifies JWT and attaches req.user. Enforces active-account check when resolver is registered.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Invalid or expired session token', 401, 'INVALID_TOKEN');
  }

  if (activeUserResolver) {
    const freshUser = await activeUserResolver(decoded.sub);
    if (!freshUser) {
      throw new AppError('Account no longer exists', 401, 'UNAUTHORIZED');
    }
    if (!freshUser.isActive) {
      throw new AppError('Account is deactivated. Contact your Admin.', 403, 'ACCOUNT_DEACTIVATED');
    }
    req.user = {
      id: String(freshUser.id),
      username: freshUser.username,
      role: freshUser.role,
      permissions: freshUser.permissions,
    };
  } else {
    req.user = {
      id: String(decoded.sub),
      username: decoded.username,
      role: decoded.role,
      permissions: decoded.permissions || {},
    };
  }

  next();
});

/**
 * Restricts route access to Shop Owner (Admin) role only.
 */
export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
  }
  if (req.user.role !== 'Admin') {
    return next(
      new AppError(
        'Access Restricted: Only the Shop Owner (Admin) can perform this action.',
        403,
        'FORBIDDEN'
      )
    );
  }
  return next();
}

/**
 * Restricts route access to Admin or Staff users granted the given permission key.
 * @param {string} permissionKey
 */
export function requirePermission(permissionKey) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (req.user.role === 'Admin') {
      return next();
    }
    if (req.user.permissions?.[permissionKey] === true) {
      return next();
    }
    return next(
      new AppError(
        'Access Restricted: You do not have permission to perform this action.',
        403,
        'FORBIDDEN'
      )
    );
  };
}
