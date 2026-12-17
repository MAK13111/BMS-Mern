import { z } from 'zod';

export const listAuditQuerySchema = z.object({
  actionCategory: z.string().trim().optional(),
  actor: z.string().trim().optional(),
  search: z.string().trim().optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
