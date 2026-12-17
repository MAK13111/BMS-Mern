import { z } from 'zod';

const accountGroupEnum = z.enum([
  'Cash-in-Hand',
  'Bank Accounts',
  'Sundry Debtors',
  'Sundry Creditors',
  'Sales Accounts',
  'Purchase Accounts',
  'Indirect Expenses',
  'Indirect Income',
  'Capital Account',
]);

const contactFields = {
  contactNumber: z.string().trim().max(40).optional().default(''),
  address: z.string().trim().max(240).optional().default(''),
  gstNumber: z.string().trim().max(40).optional().default(''),
};

export const ledgerIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const createLedgerSchema = z.object({
  name: z.string().trim().min(2).max(140),
  accountGroup: accountGroupEnum,
  openingBalancePaise: z.number().int().min(0).default(0),
  openingBalanceType: z.enum(['Dr', 'Cr']).default('Dr'),
  ...contactFields,
});

export const updateLedgerSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  accountGroup: accountGroupEnum.optional(),
  openingBalancePaise: z.number().int().min(0).optional(),
  openingBalanceType: z.enum(['Dr', 'Cr']).optional(),
  contactNumber: z.string().trim().max(40).optional(),
  address: z.string().trim().max(240).optional(),
  gstNumber: z.string().trim().max(40).optional(),
});

export const voucherIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const createVoucherSchema = z.object({
  voucherType: z.enum(['Payment', 'Receipt', 'Contra', 'Journal']),
  voucherDate: z.coerce.date().optional(),
  debitLedgerId: z.string().trim().min(1),
  creditLedgerId: z.string().trim().min(1),
  amountPaise: z.number().int().positive(),
  narration: z.string().trim().max(300).optional().default(''),
});

export const updateVoucherSchema = createVoucherSchema;
