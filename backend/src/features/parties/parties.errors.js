import AppError from '../../core/AppError.js';

export const partyNotFound = () => new AppError('Party (supplier) not found', 404, 'PARTY_NOT_FOUND');

export const duplicateParty = () =>
  new AppError('A Party with this name already exists', 409, 'DUPLICATE_PARTY');

export const departmentNotFound = () =>
  new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');

export const duplicateDepartment = () =>
  new AppError('A Department with this name already exists', 409, 'DUPLICATE_DEPARTMENT');

export const referencedEntityBlocked = (message) =>
  new AppError(message, 409, 'ENTITY_IN_USE');
