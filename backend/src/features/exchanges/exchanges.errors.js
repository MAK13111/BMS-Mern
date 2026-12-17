import AppError from '../../core/AppError.js';

export const duplicateExchangeBarcode = (barcode) =>
  new AppError(`Barcode "${barcode}" cannot appear twice in an exchange`, 400, 'DUPLICATE_BARCODE');

export const exchangeDiscountInvalid = () =>
  new AppError(
    'Discount on replacement items cannot exceed their subtotal',
    400,
    'DISCOUNT_SAFETY_CAP'
  );
