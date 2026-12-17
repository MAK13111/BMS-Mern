import AppError from '../../core/AppError.js';

export const ledgerAlreadyExists = (name) =>
  new AppError(`Ledger "${name}" already exists`, 409, 'LEDGER_ALREADY_EXISTS');

export const ledgerNotFound = () =>
  new AppError('Ledger account not found', 404, 'LEDGER_NOT_FOUND');

export const ledgerSystemProtected = () =>
  new AppError(
    'System ledgers cannot be deleted or renamed because auto-vouchers depend on them',
    400,
    'LEDGER_SYSTEM_PROTECTED'
  );

export const ledgerInUse = () =>
  new AppError(
    'Ledger has posted vouchers and cannot be deleted. Create a reversing voucher instead.',
    409,
    'LEDGER_IN_USE'
  );

export const voucherNotFound = () =>
  new AppError('Voucher not found', 404, 'VOUCHER_NOT_FOUND');

export const autoVoucherNotEditable = () =>
  new AppError(
    'Auto-generated vouchers cannot be edited directly. Edit the source bill instead.',
    400,
    'AUTO_VOUCHER_NOT_EDITABLE'
  );

export const unbalancedVoucher = () =>
  new AppError(
    'Voucher entries must balance (total Debits must equal total Credits and be > ₹0)',
    400,
    'UNBALANCED_VOUCHER'
  );
