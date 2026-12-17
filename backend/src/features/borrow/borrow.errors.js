import AppError from '../../core/AppError.js';

export const borrowAccountNotFound = () =>
  new AppError('Credit account was not found', 404, 'BORROW_ACCOUNT_NOT_FOUND');

export const invalidPaymentAmount = (remainingPaise) =>
  new AppError(
    `Payment amount must be greater than ₹0 and at most ₹${(remainingPaise / 100).toFixed(2)}`,
    400,
    'INVALID_BORROW_PAYMENT'
  );
