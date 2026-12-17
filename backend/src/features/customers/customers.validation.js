import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const customerIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid customer ID'),
});

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(120),
  phone: z.string().trim().max(30).optional().default(''),
});

export const updateCustomerSchema = z
  .object({
    name: z.string().trim().min(1, 'Customer name is required').max(120).optional(),
    phone: z.string().trim().max(30).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });
