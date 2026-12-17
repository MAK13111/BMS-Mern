import AppError from '../../core/AppError.js';

export const purchaseNotFound = () =>
  new AppError('Purchase bill not found', 404, 'PURCHASE_NOT_FOUND');

export const purchaseDeleteBlocked = (billNumber) =>
  new AppError(
    `Cannot delete Purchase Bill #${billNumber} because one or more units from this bill have already been sold or returned.`,
    409,
    'PURCHASE_DELETE_BLOCKED'
  );

export const invalidPurchasePayment = (message) =>
  new AppError(message, 400, 'INVALID_PURCHASE_PAYMENT');

export const referencedPartyMissing = () =>
  new AppError('Selected supplier Party was not found', 404, 'PARTY_NOT_FOUND');

export const referencedDepartmentMissing = (deptId) =>
  new AppError(`Department ${deptId} was not found`, 404, 'DEPARTMENT_NOT_FOUND');
