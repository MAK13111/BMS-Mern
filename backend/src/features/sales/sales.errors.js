import AppError from '../../core/AppError.js';

export const saleNotFound = () => new AppError('Sale bill not found', 404, 'SALE_NOT_FOUND');

export const duplicateBillNumber = (billNumber) =>
  new AppError(`Bill number "${billNumber}" already exists`, 409, 'DUPLICATE_BILL_NUMBER');

export const negativeDiscountBlocked = (message) =>
  new AppError(message, 400, 'DISCOUNT_SAFETY_CAP');

export const discountLimitExceeded = (maxPct) =>
  new AppError(
    `Discount exceeds your configured Staff limit of ${maxPct}%`,
    403,
    'DISCOUNT_LIMIT_EXCEEDED'
  );

export const invalidPaymentSplit = (message) =>
  new AppError(message, 400, 'INVALID_PAYMENT');

export const returnQtyExceeded = (itemName, maxReturnable) =>
  new AppError(
    `Cannot return more than ${maxReturnable} unit(s) of "${itemName}"`,
    409,
    'RETURN_QTY_EXCEEDED'
  );
