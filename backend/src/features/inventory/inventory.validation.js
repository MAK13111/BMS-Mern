import { z } from 'zod';

export const updateItemSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    size: z.string().trim().min(1).max(40).optional(),
    intendedSellPricePaise: z.number().int().min(0).optional(),
    minStockThreshold: z.number().int().min(0).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one item field to update',
  });

export const updateThresholdSchema = z.object({
  minStockThreshold: z.number().int().min(0),
});
