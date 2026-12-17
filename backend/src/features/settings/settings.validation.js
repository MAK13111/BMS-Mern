import { z } from 'zod';

export const updateShopSchema = z.object({
  shopName: z.string().trim().min(1).max(140),
  tagline: z.string().trim().max(140).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  gstNumber: z.string().trim().max(30).optional().default(''),
  receiptFooterNote: z.string().trim().max(300).optional().default(''),
});

export const updatePrinterSchema = z.object({
  connectionMethod: z.enum(['usb', 'network', 'bluetooth']).default('usb'),
  paperWidthMm: z.union([z.literal(58), z.literal(80)]).default(80),
  autoCut: z.boolean().default(true),
  autoPrintOnSaleSave: z.boolean().default(true),
});

export const updateBarcodeCounterSchema = z.object({
  nextSeq: z.number().int().min(1),
  confirmOverlap: z.boolean().optional().default(false),
});
