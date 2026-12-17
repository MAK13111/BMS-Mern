import AppError from '../../core/AppError.js';

export const barcodeNotFound = (barcode) =>
  new AppError(`Barcode "${barcode}" was not found`, 404, 'BARCODE_NOT_FOUND');

export const barcodeNotAvailable = (barcode, status) =>
  new AppError(
    `Barcode "${barcode}" is not available (current status: ${status})`,
    409,
    'BARCODE_NOT_AVAILABLE'
  );

export const barcodeNotSold = (barcode, status) =>
  new AppError(
    `Barcode "${barcode}" cannot be returned/exchanged because its status is ${status}`,
    409,
    'BARCODE_NOT_SOLD'
  );

export const insufficientOldDataStock = (itemName, available) =>
  new AppError(
    `Insufficient stock for "${itemName}" (${available} remaining)`,
    409,
    'INSUFFICIENT_STOCK'
  );

export const itemNotFound = () =>
  new AppError('Item not found in catalog', 404, 'ITEM_NOT_FOUND');

export const duplicateItem = (name, size) =>
  new AppError(`Item "${name}" (size ${size}) already exists in this department`, 409, 'ITEM_ALREADY_EXISTS');

export const barcodeOverlapConfirmationRequired = (nextSeq, currentSeq) =>
  new AppError(
    `Next barcode counter (${nextSeq}) overlaps already assigned sequence (${currentSeq}). Confirm override to proceed.`,
    409,
    'BARCODE_OVERLAP_CONFIRMATION_REQUIRED'
  );

export const oldDataImportValidationError = (message, rowErrors = []) => {
  const err = new AppError(message, 400, 'OLD_DATA_IMPORT_VALIDATION_FAILED');
  err.rowErrors = rowErrors;
  return err;
};
