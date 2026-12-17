import AppError from '../../core/AppError.js';

export const duplicateReturnBarcode = (barcode) =>
  new AppError(`Barcode "${barcode}" is listed more than once`, 400, 'DUPLICATE_BARCODE');

export const partyRequiredForReturn = () =>
  new AppError('Supplier Party not found for Purchase Return', 404, 'PARTY_NOT_FOUND');
