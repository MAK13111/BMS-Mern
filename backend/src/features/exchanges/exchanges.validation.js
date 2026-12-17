import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createExchangeSchema = z.object({
  exchangeDate: z.coerce.date(),
  customerName: z.string().trim().max(120).optional().default(''),
  customerPhone: z.string().trim().max(30).optional().default(''),
  returnedBarcodes: z
    .array(z.string().trim().min(1))
    .min(1, 'At least one returned sold barcode is required')
    .max(100),
  newItems: z
    .array(
      z.object({
        stockSource: z.enum(['NEW', 'OLD_DATA']),
        unitBarcodeId: z.string().regex(objectIdRegex).nullable().optional().default(null),
        oldDataItemId: z.string().regex(objectIdRegex).nullable().optional().default(null),
        barcode: z.string().trim().optional().default(''),
        itemName: z.string().trim().min(1),
        size: z.string().trim().optional().default(''),
        mrpPaise: z.coerce.number().int().min(0),
        quantity: z.coerce.number().int().min(1).max(100),
      })
    )
    .min(1, 'At least one replacement item is required')
    .max(100),
  discountPaise: z.coerce.number().int().min(0).optional().default(0),
  note: z.string().trim().max(300).optional().default(''),
});

export const listExchangesQuerySchema = z.object({
  search: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
