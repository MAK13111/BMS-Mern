import AppError from '../../core/AppError.js';

export const customerNotFound = () => new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');

export const duplicateCustomerPhone = () =>
  new AppError('Another customer already uses this phone number', 409, 'DUPLICATE_CUSTOMER_PHONE');
