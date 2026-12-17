import AppError from '../../core/AppError.js';

export const invalidCredentials = () =>
  new AppError('Invalid username or password', 401, 'INVALID_CREDENTIALS');

export const accountDeactivated = () =>
  new AppError('Account is deactivated. Contact your Admin.', 403, 'ACCOUNT_DEACTIVATED');
