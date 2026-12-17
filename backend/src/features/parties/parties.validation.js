import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const idParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid ID'),
});

export const createPartySchema = z.object({
  name: z.string().trim().min(1, 'Party name is required').max(120),
  phone: z.string().trim().max(30).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  gstNumber: z.string().trim().max(30).optional().default(''),
});

export const updatePartySchema = z
  .object({
    name: z.string().trim().min(1, 'Party name is required').max(120).optional(),
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(300).optional(),
    gstNumber: z.string().trim().max(30).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required for update',
  });

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(1, 'Department name is required').max(80),
});

export const updateDepartmentSchema = z.object({
  name: z.string().trim().min(1, 'Department name is required').max(80),
});
