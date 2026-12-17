import AppError from '../../core/AppError.js';

export const auditQueryInvalid = (message) => new AppError(message, 400, 'AUDIT_QUERY_INVALID');
