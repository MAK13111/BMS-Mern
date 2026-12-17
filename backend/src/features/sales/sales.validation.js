import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const saleIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid sale bill ID'),
});

const saleLineSchema = z.object({
  stockSource: z.enum(['NEW', 'OLD_DATA']),
  unitBarcodeId: z.string().regex(objectIdRegex).nullable().optional().default(null),
  oldDataItemId: z.string().regex(objectIdRegex).nullable().optional().default(null),
  barcode: z.string().trim().optional().default(''),
  itemId: z.string().regex(objectIdRegex).nullable().optional().default(null),
  itemName: z.string().trim().min(1),
  size: z.string().trim().optional().default(''),
  costPricePaise: z.coerce.number().int().min(0).optional().default(0),
  mrpPaise: z.coerce.number().int().min(0),
  quantity: z.coerce.number().int().min(1).max(500),
  overridePricePaise: z.coerce.number().int().min(0).nullable().optional().default(null),
});

export const createSaleSchema = z.object({
  billNumber: z.string().trim().max(40).optional().default(''),
  billDate: z.coerce.date(),
  customerName: z.string().trim().max(120).optional().default(''),
  customerPhone: z.string().trim().max(30).optional().default(''),
  paymentMode: z.enum(['Cash', 'Online', 'Split', 'Partial']),
  cashPaidPaise: z.coerce.number().int().min(0).optional().default(0),
  onlinePaidPaise: z.coerce.number().int().min(0).optional().default(0),
  upfrontPaidPaise: z.coerce.number().int().min(0).optional().default(0),
  dueDate: z.coerce.date().nullable().optional().default(null),
  discountAmountPaise: z.coerce.number().int().min(0).optional().default(0),
  items: z.array(saleLineSchema).min(1, 'At least one item is required').max(200),
});

export const updateSaleSchema = z.object({
  billNumber: z.string().trim().min(1).max(40).optional(),
  billDate: z.coerce.date().optional(),
  customerName: z.string().trim().max(120).optional(),
  customerPhone: z.string().trim().max(30).optional(),
  discountAmountPaise: z.coerce.number().int().min(0).optional(),
  itemOverrides: z
    .array(
      z.object({
        index: z.coerce.number().int().min(0),
        overridePricePaise: z.coerce.number().int().min(0).nullable(),
      })
    )
    .optional(),
});

export const listSalesQuerySchema = z.object({
  paymentCategory: z.enum(['Cash', 'Credited']).optional(),
  search: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
