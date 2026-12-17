import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createPurchaseReturnSchema = z.object({
  partyId: z.string().regex(objectIdRegex, 'Valid supplier Party is required'),
  returnDate: z.coerce.date(),
  reason: z.string().trim().min(2, 'Return reason is required').max(300),
  barcodes: z
    .array(z.string().trim().min(1))
    .min(1, 'At least one unsold barcode is required')
    .max(200),
});

export const listReturnsQuerySchema = z.object({
  search: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const listPurchaseReturnsQuerySchema = listReturnsQuerySchema;

export const createSalesReturnSchema = z
  .object({
    returnDate: z.coerce.date(),
    reason: z.string().trim().min(2, 'Return reason is required').max(300),
    saleBillId: z.string().regex(objectIdRegex).nullable().optional().default(null),
    items: z
      .array(
        z.object({
          itemIndex: z.coerce.number().int().min(0),
          quantity: z.coerce.number().int().min(1).max(500),
        })
      )
      .optional()
      .default([]),
    barcodes: z.array(z.string().trim().min(1)).optional().default([]),
  })
  .refine((data) => (data.saleBillId && data.items.length > 0) || data.barcodes.length > 0, {
    message: 'Provide either a sale bill with item quantities or sold barcode(s)',
  });
