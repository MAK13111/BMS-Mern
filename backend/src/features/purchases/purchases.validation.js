import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const purchaseIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid purchase bill ID'),
});

const lineItemSchema = z.object({
  itemName: z.string().trim().min(1, 'Item name is required').max(160),
  departmentId: z.string().regex(objectIdRegex, 'Valid department is required'),
  size: z.string().trim().min(1, 'Size is required').max(40),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(5000),
  buyRatePaise: z.coerce.number().int().min(0, 'Buy rate cannot be negative'),
  intendedSellPricePaise: z.coerce.number().int().min(0, 'Intended sell price cannot be negative'),
});

export const createPurchaseSchema = z.object({
  partyId: z.string().regex(objectIdRegex, 'Valid supplier Party is required'),
  billDate: z.coerce.date(),
  invoiceNumber: z.string().trim().max(80).optional().default(''),
  paymentType: z.enum(['Cash', 'Credited']),
  upfrontPaidPaise: z.coerce.number().int().min(0).optional().default(0),
  dueDate: z.coerce.date().nullable().optional().default(null),
  cgstPct: z.coerce.number().min(0).max(100).optional().default(0),
  sgstPct: z.coerce.number().min(0).max(100).optional().default(0),
  igstPct: z.coerce.number().min(0).max(100).optional().default(0),
  supplierDiscountPct: z.coerce.number().min(0).max(100).optional().default(0),
  items: z.array(lineItemSchema).min(1, 'At least one line item is required').max(200),
});

export const listPurchasesQuerySchema = z.object({
  paymentType: z.enum(['Cash', 'Credited']).optional(),
  partyId: z.string().regex(objectIdRegex).optional(),
  deleted: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  search: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
