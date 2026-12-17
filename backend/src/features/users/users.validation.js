import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const userIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid user ID'),
});

export const createUserSchema = z.object({
  username: z.string().trim().min(2, 'Username must be at least 2 characters').max(60),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(['Admin', 'User']).default('User'),
});

export const updateUserSchema = z
  .object({
    username: z.string().trim().min(2, 'Username must be at least 2 characters').max(60).optional(),
    role: z.enum(['Admin', 'User']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const resetPasswordSchema = z.object({
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const updatePermissionsSchema = z
  .object({
    canViewCostPrice: z.boolean().optional(),
    maxDiscountPct: z.number().min(0).max(100).optional(),
    canEditSaleBills: z.boolean().optional(),
    canRecordBorrowPayments: z.boolean().optional(),
    canManageVouchers: z.boolean().optional(),
    canViewProfitReport: z.boolean().optional(),
    canViewBalanceSheet: z.boolean().optional(),
    canExportReports: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one permission field is required',
  });
