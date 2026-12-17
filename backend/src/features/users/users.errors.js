import AppError from '../../core/AppError.js';

export const userNotFound = () => new AppError('User account not found', 404, 'USER_NOT_FOUND');

export const duplicateUsername = () =>
  new AppError('Username already exists', 409, 'DUPLICATE_USERNAME');

export const lockoutBlocked = (message) => new AppError(message, 409, 'ACCOUNT_LOCKOUT_GUARD');

export const permissionTargetInvalid = () =>
  new AppError(
    'Granular permissions can only be configured for Staff (User) accounts',
    400,
    'INVALID_PERMISSION_TARGET'
  );
